import React, {useEffect, useRef, useState} from 'react';
import {
  Bell,
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  Edit2,
  Moon,
  Plus,
  RefreshCw,
  Sliders,
  Sun,
  Tag,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  CategoryItem,
  Orientation,
  TaskItem,
  TimeFormat,
  TimeGranularity,
} from '../types/timeline';
import {TASK_COLORS} from '../utils/colors';
import {playNotificationChime, requestBrowserNotificationPermission} from '../utils/notifications';
import {
  pullFromGitHubGist,
  pullFromSyncServer,
  pushToGitHubGist,
  pushToSyncServer,
} from '../utils/syncClient';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  categories: CategoryItem[];
  tasks: TaskItem[];
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddCategory: () => void;
  onEditCategory: (category: CategoryItem) => void;
  onImportBackup: (data: {
    tasks: TaskItem[];
    categories: CategoryItem[];
    settings?: Partial<AppSettings>;
  }) => void;
}

type SettingsTab = 'general' | 'categories' | 'notifications' | 'sync';

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  categories,
  tasks,
  onClose,
  onUpdateSettings,
  onAddCategory,
  onEditCategory,
  onImportBackup,
}) => {
  const [tab, setTab] = useState<SettingsTab>('general');
  const [syncStatus, setSyncStatus] = useState<{type: 'ok' | 'err'; text: string} | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExportJSON = () => {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      tasks,
      categories,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zamannegar-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        if (parsed && Array.isArray(parsed.tasks) && Array.isArray(parsed.categories)) {
          onImportBackup({
            tasks: parsed.tasks,
            categories: parsed.categories,
            settings: parsed.settings,
          });
          setSyncStatus({type: 'ok', text: 'فایل پشتیبان با موفقیت بازیابی شد.'});
        } else {
          setSyncStatus({type: 'err', text: 'ساختار فایل پشتیبان معتبر نیست.'});
        }
      } catch {
        setSyncStatus({type: 'err', text: 'خطا در خواندن فایل JSON.'});
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleServerPush = async () => {
    setSyncBusy(true);
    setSyncStatus(null);
    const res = await pushToSyncServer(settings.syncServerUrl, settings.syncKey, {
      tasks,
      categories,
      settings,
    });
    setSyncBusy(false);
    if (res.ok) {
      onUpdateSettings({lastSyncedAt: res.updatedAt});
      setSyncStatus({
        type: 'ok',
        text: 'اطلاعات با موفقیت روی سرور ابری ذخیره شد. با همین کد در دستگاه دیگر دریافت کنید.',
      });
    } else {
      setSyncStatus({type: 'err', text: res.error || 'خطا در همگام‌سازی'});
    }
  };

  const handleServerPull = async () => {
    setSyncBusy(true);
    setSyncStatus(null);
    const res = await pullFromSyncServer(settings.syncServerUrl, settings.syncKey);
    setSyncBusy(false);
    if (res.ok && res.data) {
      onImportBackup({
        tasks: res.data.tasks,
        categories: res.data.categories,
        settings: res.data.settings || undefined,
      });
      onUpdateSettings({lastSyncedAt: res.data.updatedAt});
      setSyncStatus({type: 'ok', text: 'اطلاعات از سرور ابری دریافت و جایگزین شد.'});
    } else {
      setSyncStatus({type: 'err', text: res.error || 'خطا در دریافت'});
    }
  };

  const handleGistPush = async () => {
    setSyncBusy(true);
    setSyncStatus(null);
    const res = await pushToGitHubGist(settings.gistToken || '', settings.gistId, {
      updatedAt: new Date().toISOString(),
      tasks,
      categories,
      settings,
    });
    setSyncBusy(false);
    if (res.ok && res.gistId) {
      onUpdateSettings({gistId: res.gistId, lastSyncedAt: new Date().toISOString()});
      setSyncStatus({
        type: 'ok',
        text: `بکاپ دائمی روی GitHub Gist ذخیره شد (شناسه: ${res.gistId}).`,
      });
    } else {
      setSyncStatus({type: 'err', text: res.error || 'خطا در اتصال به GitHub'});
    }
  };

  const handleGistPull = async () => {
    setSyncBusy(true);
    setSyncStatus(null);
    const res = await pullFromGitHubGist(settings.gistToken || '', settings.gistId || '');
    setSyncBusy(false);
    if (res.ok && res.data) {
      onImportBackup({
        tasks: res.data.tasks,
        categories: res.data.categories,
        settings: res.data.settings || undefined,
      });
      setSyncStatus({type: 'ok', text: 'اطلاعات از GitHub Gist بازیابی شد.'});
    } else {
      setSyncStatus({type: 'err', text: res.error || 'خطا در دریافت از GitHub'});
    }
  };

  const tabs: Array<{id: SettingsTab; label: string; icon: React.ReactNode}> = [
    {id: 'general', label: 'ظاهر و زمان', icon: <Sliders className="h-3.5 w-3.5" />},
    {id: 'categories', label: 'دسته‌بندی‌ها', icon: <Tag className="h-3.5 w-3.5" />},
    {id: 'notifications', label: 'اعلان‌ها', icon: <Bell className="h-3.5 w-3.5" />},
    {id: 'sync', label: 'همگام‌سازی و پشتیبان', icon: <Cloud className="h-3.5 w-3.5" />},
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#2D2E30] dark:bg-[#1E1F20]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[#2D2E30]">
          <h2 id="settings-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
            تنظیمات زمان‌نگار
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تنظیمات"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#2D2E30] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/70 px-4 py-2 dark:border-[#2D2E30] dark:bg-[#171819]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setSyncStatus(null);
              }}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-blue-600 text-white dark:bg-[#8AB4F8] dark:text-slate-950'
                  : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-[#262729]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'general' && (
            <div className="flex flex-col gap-5">
              {/* Theme */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">تم برنامه</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    انتخاب بین حالت تیره و روشن (بدون ریلود صفحه)
                  </div>
                </div>
                <div className="flex gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#3C4043] dark:bg-[#131314]">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({theme: 'dark'})}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                      settings.theme === 'dark'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-[#2D2E30] dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Moon className="h-3.5 w-3.5" />
                    <span>تیره</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({theme: 'light'})}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
                      settings.theme === 'light'
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-[#2D2E30] dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Sun className="h-3.5 w-3.5" />
                    <span>روشن</span>
                  </button>
                </div>
              </div>

              {/* Time Format (12h AM/PM vs 24h) */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">فرمت نمایش ساعت</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    نمایش ساعت‌ها به صورت ۱۲ ساعته (AM / PM) یا ۲۴ ساعته
                  </div>
                </div>
                <div className="flex gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#3C4043] dark:bg-[#131314]">
                  {(['12h', '24h'] as TimeFormat[]).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => onUpdateSettings({timeFormat: fmt})}
                      className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                        settings.timeFormat === fmt
                          ? 'bg-white text-slate-900 shadow-sm dark:bg-[#2D2E30] dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {fmt === '12h' ? 'AM / PM (۱۲ ساعته)' : '۲۴ ساعته'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Default Orientation & Granularity */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                  <div className="mb-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    چیدمان پیش‌فرض خط زمان
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['horizontal', 'vertical'] as Orientation[]).map((ori) => (
                      <button
                        key={ori}
                        type="button"
                        onClick={() => onUpdateSettings({orientation: ori})}
                        className={`rounded-lg border py-2 text-xs font-medium ${
                          settings.orientation === ori
                            ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:border-[#8AB4F8] dark:text-[#8AB4F8]'
                            : 'border-slate-200 text-slate-600 dark:border-[#3C4043] dark:text-slate-300'
                        }`}
                      >
                        {ori === 'horizontal' ? 'افقی' : 'عمودی'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                  <div className="mb-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    دقت پیش‌فرض خط زمان
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {([5, 15, 30, 60] as TimeGranularity[]).map((g) => (
                      <button
                        key={g}
                        type="button"
                        onClick={() => onUpdateSettings({granularity: g})}
                        className={`rounded-lg border py-2 text-xs font-medium ${
                          settings.granularity === g
                            ? 'border-blue-600 bg-blue-600/10 text-blue-700 dark:border-[#8AB4F8] dark:text-[#8AB4F8]'
                            : 'border-slate-200 text-slate-600 dark:border-[#3C4043] dark:text-slate-300'
                        }`}
                      >
                        {g === 60 ? '۱س' : g === 30 ? '۳۰د' : g === 15 ? '۱۵د' : '۵د'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'categories' && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  دسته‌بندی‌ها، رنگ‌ها و وضعیت محاسبه خودکار در آمار را اینجا مدیریت کنید.
                </p>
                <button
                  type="button"
                  onClick={onAddCategory}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-[#8AB4F8] dark:text-slate-950"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>دسته جدید</span>
                </button>
              </div>

              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-[#2D2E30] dark:border-[#2D2E30]">
                {categories.map((cat) => {
                  const palette = TASK_COLORS[cat.color];
                  return (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className={`h-3.5 w-3.5 rounded-full ${palette.dotClass}`} />
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {cat.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {cat.trackByDefault ? 'محاسبه خودکار در گزارش' : 'محاسبه اختیاری'}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditCategory(cat)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
                        >
                          <Edit2 className="h-3 w-3" />
                          <span>ویرایش</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="flex flex-col gap-4">
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    فعال‌سازی یادآور و نوتیفیکیشن تسک‌ها
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    پخش زنگ ملایم + اعلان مرورگر و بنر داخل برنامه هنگام رسیدن زمان تسک
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notificationsEnabled}
                  onChange={(e) => onUpdateSettings({notificationsEnabled: e.target.checked})}
                  className="h-5 w-5 rounded border-slate-300 text-blue-600"
                />
              </label>

              <div className="rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                <label
                  htmlFor="default-reminder-select"
                  className="mb-1.5 block text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  زمان یادآور پیش‌فرض برای تسک‌های جدید
                </label>
                <select
                  id="default-reminder-select"
                  value={settings.defaultReminderMinutes == null ? 'none' : String(settings.defaultReminderMinutes)}
                  onChange={(e) =>
                    onUpdateSettings({
                      defaultReminderMinutes: e.target.value === 'none' ? null : Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                >
                  <option value="none">بدون یادآور پیش‌فرض</option>
                  <option value="0">دقیقاً سر ساعت شروع</option>
                  <option value="5">۵ دقیقه قبل از شروع</option>
                  <option value="10">۱۰ دقیقه قبل از شروع</option>
                  <option value="15">۱۵ دقیقه قبل از شروع</option>
                  <option value="30">۳۰ دقیقه قبل از شروع</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const perm = await requestBrowserNotificationPermission();
                    setNotifPerm(perm);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-[#8AB4F8]"
                >
                  <Bell className="h-4 w-4" />
                  <span>
                    {notifPerm === 'granted'
                      ? 'دسترسی نوتیفیکیشن مرورگر فعال است'
                      : 'درخواست مجوز نوتیفیکیشن مرورگر'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => playNotificationChime()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>تست صدای اعلان</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'sync' && (
            <div className="flex flex-col gap-5">
              {syncStatus && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    syncStatus.type === 'ok'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {syncStatus.text}
                </div>
              )}

              {/* Server Cloud Sync */}
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Cloud className="h-4 w-4 text-blue-600 dark:text-[#8AB4F8]" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      همگام‌سازی ابری بین ویندوز و اندروید
                    </h3>
                  </div>
                  {settings.lastSyncedAt && (
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      آخرین سینک: {new Date(settings.lastSyncedAt).toLocaleTimeString('fa-IR')}
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  یک کد اختصاصی مشترک انتخاب کنید (یا کد خودکار را کپی کنید) و در ویندوز و موبایل روی «ارسال به ابر» یا «دریافت از ابر» بزنید.
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="sync-key-input"
                      className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                      کد همگام‌سازی (Sync Key)
                    </label>
                    <input
                      id="sync-key-input"
                      type="text"
                      dir="ltr"
                      value={settings.syncKey}
                      onChange={(e) => onUpdateSettings({syncKey: e.target.value})}
                      placeholder="مثلاً: ZN-ALI2026"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-xs text-slate-900 dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="sync-url-input"
                      className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                      آدرس سرور همگام‌سازی
                    </label>
                    <input
                      id="sync-url-input"
                      type="url"
                      dir="ltr"
                      value={settings.syncServerUrl}
                      onChange={(e) => onUpdateSettings({syncServerUrl: e.target.value})}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-xs text-slate-900 dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleServerPush}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-[#8AB4F8] dark:text-slate-950"
                  >
                    <CloudUpload className="h-4 w-4" />
                    <span>ارسال به ابر</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleServerPull}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
                  >
                    <CloudDownload className="h-4 w-4" />
                    <span>دریافت از ابر</span>
                  </button>
                </div>
              </div>

              {/* GitHub Gist Personal Sync */}
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-emerald-500" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    همگام‌سازی دائمی با GitHub Gist (اختیاری)
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  برای نگهداری همیشگی روی اکانت گیت‌هاب شخصی خودتان (حتی کاملاً مستقل از این سرور)، یک توکن با دسترسی gist وارد کنید.
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="gist-token-input"
                      className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                      GitHub Token
                    </label>
                    <input
                      id="gist-token-input"
                      type="password"
                      dir="ltr"
                      value={settings.gistToken || ''}
                      onChange={(e) => onUpdateSettings({gistToken: e.target.value})}
                      placeholder="ghp_..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-xs text-slate-900 dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="gist-id-input"
                      className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                      Gist ID (بار اول خودکار ساخته می‌شود)
                    </label>
                    <input
                      id="gist-id-input"
                      type="text"
                      dir="ltr"
                      value={settings.gistId || ''}
                      onChange={(e) => onUpdateSettings({gistId: e.target.value})}
                      placeholder="a1b2c3d4..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-xs text-slate-900 dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleGistPush}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    <CloudUpload className="h-3.5 w-3.5" />
                    <span>ذخیره در Gist</span>
                  </button>
                  <button
                    type="button"
                    disabled={syncBusy}
                    onClick={handleGistPull}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
                  >
                    <CloudDownload className="h-3.5 w-3.5" />
                    <span>دریافت از Gist</span>
                  </button>
                </div>
              </div>

              {/* Local JSON Backup & Restore */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 dark:border-[#2D2E30]">
                <div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    فایل پشتیبان محلی (JSON)
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    خروجی گرفتن یا بازیابی دستی فایل پشتیبان
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportJSON}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>پشتیبان (Export)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>بازیابی (Import)</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json"
                    onChange={handleImportFile}
                    className="hidden"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
