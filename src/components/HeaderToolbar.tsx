import React from 'react';
import {
  BarChart2,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  Redo2,
  RotateCw,
  Settings,
  Undo2,
} from 'lucide-react';
import type {
  AppSettings,
  CalendarViewMode,
  Orientation,
  TimeGranularity,
} from '../types/timeline';
import {formatPersianDate} from '../utils/timeUtils';

interface HeaderToolbarProps {
  anchorDateKey: string;
  settings: AppSettings;
  onChangeViewMode: (mode: CalendarViewMode) => void;
  onToggleOrientation: () => void;
  onChangeGranularity: (g: TimeGranularity) => void;
  onOpenSettings: () => void;
  onToggleSidebar: () => void;
  onStepDate: (delta: -1 | 1) => void;
  onGoToday: () => void;
  onNewTask: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

const VIEW_TABS: Array<{id: CalendarViewMode; label: string}> = [
  {id: 'day', label: 'روزانه'},
  {id: 'stacked', label: 'زیر هم'},
  {id: 'week', label: 'هفتگی'},
  {id: 'month', label: 'ماهانه'},
];

const GRANULARITY_OPTIONS: Array<{value: TimeGranularity; label: string}> = [
  {value: 5, label: '۵ دقیقه'},
  {value: 15, label: '۱۵ دقیقه'},
  {value: 30, label: '۳۰ دقیقه'},
  {value: 60, label: '۱ ساعت'},
];

export const HeaderToolbar: React.FC<HeaderToolbarProps> = ({
  anchorDateKey,
  settings,
  onChangeViewMode,
  onToggleOrientation,
  onChangeGranularity,
  onOpenSettings,
  onToggleSidebar,
  onStepDate,
  onGoToday,
  onNewTask,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}) => {
  const persianDate = formatPersianDate(anchorDateKey);
  const orientationLabel: Record<Orientation, string> = {
    horizontal: 'افقی',
    vertical: 'عمودی',
  };

  return (
    <div className="flex flex-col border-b border-slate-200 bg-white dark:border-[#2D2E30] dark:bg-[#1B1C1D]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="mx-auto flex w-full max-w-[1600px] items-center justify-between gap-3 sm:gap-8 px-3 py-3 sm:px-6">
        {/* Zone 1: Brand Icon + Title */}
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <svg
            aria-hidden="true"
            viewBox="0 0 64 64"
            className="h-7 w-7 shrink-0 rounded-lg shadow-sm"
          >
            <defs>
              <linearGradient id="zn-brand-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#2563EB" />
                <stop offset="100%" stopColor="#7C3AED" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" rx="16" fill="url(#zn-brand-grad)" />
            <rect x="12" y="16" width="26" height="8" rx="4" fill="#ffffff" />
            <rect x="22" y="28" width="30" height="8" rx="4" fill="#93C5FD" />
            <rect x="14" y="40" width="20" height="8" rx="4" fill="#34D399" />
          </svg>
          <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            زمان‌نگار
          </span>
        </div>

        {/* Zone 2: 4 clean single-line navigation links/buttons */}
        <nav aria-label="نمای تقویم" className="flex items-center gap-3 sm:gap-6 overflow-x-auto">
          {VIEW_TABS.map((tab) => {
            const active = settings.viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeViewMode(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap shrink-0 border-b-2 py-1 text-xs sm:text-sm font-medium transition-colors ${
                  active
                    ? 'border-blue-600 text-blue-600 dark:border-[#8AB4F8] dark:text-[#8AB4F8]'
                    : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary CTA */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onNewTask}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 dark:bg-[#8AB4F8] dark:text-slate-950 dark:hover:bg-[#A8C7FA]"
          >
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">تسک جدید</span>
            <span className="sm:hidden">جدید</span>
          </button>
        </div>
      </header>

      {/* Workspace Controls Toolbar */}
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-2.5 sm:px-6 dark:border-[#262729]">
        {/* Date Navigation */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onGoToday}
            className="whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
          >
            امروز
          </button>

          <div className="flex items-center rounded-lg border border-slate-200 dark:border-[#3C4043]">
            <button
              type="button"
              onClick={() => onStepDate(-1)}
              aria-label="بازه قبل"
              className="p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#2D2E30]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onStepDate(1)}
              aria-label="بازه بعد"
              className="p-1.5 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#2D2E30]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          <h1 className="mr-1 text-sm font-bold text-slate-900 dark:text-[#E3E3E3]">
            {settings.viewMode === 'month' ? persianDate.monthYear : persianDate.full}
          </h1>

          {/* Undo / Redo Buttons (Ctrl+Z / Ctrl+Y) */}
          <div className="mr-1 flex items-center rounded-lg border border-slate-200 dark:border-[#3C4043]">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              title="بازگشت (Ctrl+Z)"
              aria-label="بازگشت (Ctrl+Z)"
              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:text-slate-200 dark:hover:bg-[#2D2E30]"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              title="انجام مجدد (Ctrl+Y)"
              aria-label="انجام مجدد (Ctrl+Y)"
              className="inline-flex items-center gap-1 border-r border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Timeline Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Orientation Rotate Button */}
          <button
            type="button"
            onClick={onToggleOrientation}
            aria-label={`چرخش تایم‌لاین (حالت فعلی: ${orientationLabel[settings.orientation]})`}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#3C4043] dark:bg-[#242527] dark:text-slate-200 dark:hover:bg-[#303134]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span>چیدمان: {orientationLabel[settings.orientation]}</span>
          </button>

          {/* Granularity Selector */}
          <div
            role="group"
            aria-label="دقت خط زمان"
            className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-[#3C4043] dark:bg-[#131314]"
          >
            {GRANULARITY_OPTIONS.map((opt) => {
              const active = settings.granularity === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChangeGranularity(opt.value)}
                  aria-pressed={active}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-[#2D2E30] dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Settings Page Modal Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="تنظیمات"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>تنظیمات</span>
          </button>

          {/* Download Standalone HTML App for Android & Windows */}
          <button
            type="button"
            onClick={async () => {
              try {
                const res = await fetch('./zamannegar.html');
                let html = await res.text();
                if (typeof window !== 'undefined' && window.location.origin) {
                  html = html.replace(
                    '__DEFAULT_SYNC_SERVER__',
                    window.location.origin
                  );
                }
                const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'zamannegar.html';
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              } catch {
                // fallback handled silently
              }
            }}
            aria-label="دانلود فایل HTML برای اندروید و ویندوز"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-200 dark:hover:bg-[#2D2E30]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>دانلود HTML</span>
          </button>

          {/* Stats Sidebar Toggle */}
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-expanded={settings.showStatsSidebar}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              settings.showStatsSidebar
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-700 dark:border-[#8AB4F8]/40 dark:bg-[#8AB4F8]/15 dark:text-[#8AB4F8]'
                : 'border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:text-slate-300 dark:hover:bg-[#2D2E30]'
            }`}
          >
            <BarChart2 className="h-3.5 w-3.5" />
            <span>گزارش و دسته‌ها</span>
          </button>
        </div>
      </div>
    </div>
  );
};
