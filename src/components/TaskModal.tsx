import React, {useEffect, useState} from 'react';
import {Trash2, X} from 'lucide-react';
import type {CategoryItem, TaskColorId, TaskItem, TimeFormat} from '../types/timeline';
import {COLOR_PALETTE_LIST} from '../utils/colors';
import {
  formatDurationFa,
  from12HourParts,
  MINUTES_IN_DAY,
  to12HourParts,
  toPersianDigits,
} from '../utils/timeUtils';

interface TaskModalProps {
  isOpen: boolean;
  editingTask: TaskItem | null;
  initialDate: string;
  initialStartMin: number;
  initialEndMin: number;
  initialManualLane?: number;
  categories: CategoryItem[];
  timeFormat: TimeFormat;
  defaultReminderMinutes: number | null;
  onClose: () => void;
  onSave: (taskData: Omit<TaskItem, 'id'>, existingId?: string) => void;
  onDelete: (taskId: string) => void;
}

const HOURS_START_24 = Array.from({length: 24}, (_, i) => i);
const HOURS_END_24 = Array.from({length: 25}, (_, i) => i);
const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const FIVE_MIN_STEPS = Array.from({length: 12}, (_, i) => i * 5);

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  editingTask,
  initialDate,
  initialStartMin,
  initialEndMin,
  initialManualLane,
  categories,
  timeFormat,
  defaultReminderMinutes,
  onClose,
  onSave,
  onDelete,
}) => {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(initialDate);
  const [startMin, setStartMin] = useState(initialStartMin);
  const [endMin, setEndMin] = useState(initialEndMin);
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? 'cat-work');
  const [colorOverride, setColorOverride] = useState<TaskColorId | undefined>(undefined);
  const [completed, setCompleted] = useState(false);
  const [trackInStats, setTrackInStats] = useState(false);
  const [notes, setNotes] = useState('');
  const [manualLane, setManualLane] = useState<string>('auto');
  const [reminderVal, setReminderVal] = useState<string>('none');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDate(editingTask.date);
      setStartMin(editingTask.startMin);
      setEndMin(editingTask.endMin);
      setCategoryId(editingTask.categoryId);
      setColorOverride(editingTask.colorOverride);
      setCompleted(editingTask.completed);
      setTrackInStats(editingTask.trackInStats);
      setNotes(editingTask.notes ?? '');
      setManualLane(typeof editingTask.manualLane === 'number' ? String(editingTask.manualLane) : 'auto');
      setReminderVal(
        editingTask.reminderMinutes == null ? 'none' : String(editingTask.reminderMinutes)
      );
      setError('');
    } else {
      const defaultCat = categories[0];
      setTitle('');
      setDate(initialDate);
      setStartMin(initialStartMin);
      setEndMin(Math.max(initialStartMin + 5, initialEndMin));
      setCategoryId(defaultCat?.id ?? 'cat-work');
      setColorOverride(undefined);
      setCompleted(false);
      setTrackInStats(defaultCat?.trackByDefault ?? false);
      setNotes('');
      setManualLane(typeof initialManualLane === 'number' ? String(initialManualLane) : 'auto');
      setReminderVal(defaultReminderMinutes == null ? 'none' : String(defaultReminderMinutes));
      setError('');
    }
  }, [isOpen, editingTask, initialDate, initialStartMin, initialEndMin, initialManualLane, categories, defaultReminderMinutes]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    if (!editingTask) {
      const cat = categories.find((c) => c.id === nextCatId);
      if (cat) {
        setTrackInStats(cat.trackByDefault);
      }
    }
  };

  const startHour24 = Math.floor(startMin / 60);
  const startMinute = startMin % 60;
  const endHour24 = Math.floor(endMin / 60);
  const endMinute = endMin % 60;

  const start12 = to12HourParts(startMin);
  const isEndMidnight = endMin === MINUTES_IN_DAY;
  const end12 = isEndMidnight
    ? {hour12: 12, minute: 0, period: 'AM' as const}
    : to12HourParts(endMin);

  const updateStart24 = (h: number, m: number) => {
    const nextStart = Math.min(MINUTES_IN_DAY - 5, h * 60 + m);
    setStartMin(nextStart);
    if (endMin <= nextStart) {
      setEndMin(Math.min(MINUTES_IN_DAY, nextStart + 15));
    }
  };

  const updateEnd24 = (h: number, m: number) => {
    const nextEnd = h === 24 ? MINUTES_IN_DAY : Math.min(MINUTES_IN_DAY, h * 60 + m);
    setEndMin(nextEnd);
  };

  const updateStart12 = (h12: number, m: number, period: 'AM' | 'PM') => {
    const nextStart = from12HourParts(h12, m, period);
    setStartMin(nextStart);
    if (endMin <= nextStart) {
      setEndMin(Math.min(MINUTES_IN_DAY, nextStart + 15));
    }
  };

  const updateEnd12 = (h12: number, m: number, period: 'AM' | 'PM') => {
    let h24 = h12 % 12;
    if (period === 'PM') h24 += 12;
    const raw = h24 * 60 + m;
    // If user picks 12:00 AM for end time, treat as end of day (24:00)
    const nextEnd = raw === 0 ? MINUTES_IN_DAY : Math.min(MINUTES_IN_DAY, raw);
    setEndMin(nextEnd);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('لطفاً عنوان تسک را وارد کنید.');
      return;
    }
    if (endMin <= startMin) {
      setError('زمان پایان باید بعد از زمان شروع باشد.');
      return;
    }

    onSave(
      {
        title: trimmed,
        date,
        startMin,
        endMin,
        categoryId,
        colorOverride,
        completed,
        trackInStats,
        notes: notes.trim() || undefined,
        manualLane: manualLane === 'auto' ? undefined : Number(manualLane),
        reminderMinutes: reminderVal === 'none' ? null : Number(reminderVal),
      },
      editingTask?.id
    );
    onClose();
  };

  const activeCategory = categories.find((c) => c.id === categoryId);
  const effectiveColor = colorOverride ?? activeCategory?.color ?? 'blue';
  const durationMins = Math.max(0, endMin - startMin);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-[#2D2E30] dark:bg-[#1E1F20]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="task-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
            {editingTask ? 'ویرایش تسک' : 'تسک جدید'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پنجره"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#2D2E30] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {error && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </p>
          )}

          {/* Title */}
          <div>
            <label htmlFor="task-title-input" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              عنوان تسک
            </label>
            <input
              id="task-title-input"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً: مطالعه زبان، کلاس تخصصی، خواب..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#3C4043] dark:bg-[#131314] dark:text-white dark:focus:border-[#8AB4F8]"
            />
          </div>

          {/* Date & Category */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="task-date-input" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                تاریخ
              </label>
              <input
                id="task-date-input"
                type="date"
                dir="ltr"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono-tabular text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="task-cat-select" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                دسته‌بندی
              </label>
              <select
                id="task-cat-select"
                value={categoryId}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Start & End time (12h AM/PM or 24h) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-[#2D2E30] dark:bg-[#161718]">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                بازه زمانی ({timeFormat === '12h' ? 'AM / PM' : '۲۴ ساعته'})
              </span>
              <span className="font-semibold text-blue-600 dark:text-[#8AB4F8]">
                مدت: {durationMins > 0 ? formatDurationFa(durationMins) : 'نامعتبر'}
              </span>
            </div>

            {timeFormat === '12h' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2" dir="ltr">
                <div>
                  <span className="mb-1 block text-right text-[11px] text-slate-500 dark:text-slate-400">شروع</span>
                  <div className="flex items-center gap-1">
                    <select
                      aria-label="ساعت شروع"
                      value={start12.hour12}
                      onChange={(e) => updateStart12(Number(e.target.value), start12.minute, start12.period)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-tabular text-xs dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      {HOURS_12.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                    <span className="font-mono-tabular text-slate-400">:</span>
                    <select
                      aria-label="دقیقه شروع"
                      value={start12.minute}
                      onChange={(e) => updateStart12(start12.hour12, Number(e.target.value), start12.period)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-tabular text-xs dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      {FIVE_MIN_STEPS.map((m) => (
                        <option key={m} value={m}>
                          {String(m).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="AM یا PM شروع"
                      value={start12.period}
                      onChange={(e) => updateStart12(start12.hour12, start12.minute, e.target.value as 'AM' | 'PM')}
                      className="w-16 rounded-lg border border-slate-300 bg-white px-1.5 py-1.5 font-mono-tabular text-xs font-semibold dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      <option value="AM">AM</option>
                      <option value="PM">PM</option>
                    </select>
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-right text-[11px] text-slate-500 dark:text-slate-400">پایان</span>
                  <div className="flex items-center gap-1">
                    <select
                      aria-label="ساعت پایان"
                      value={end12.hour12}
                      onChange={(e) => updateEnd12(Number(e.target.value), end12.minute, end12.period)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-tabular text-xs dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      {HOURS_12.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                    <span className="font-mono-tabular text-slate-400">:</span>
                    <select
                      aria-label="دقیقه پایان"
                      value={end12.minute}
                      onChange={(e) => updateEnd12(end12.hour12, Number(e.target.value), end12.period)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-tabular text-xs dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      {FIVE_MIN_STEPS.map((m) => (
                        <option key={m} value={m}>
                          {String(m).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="AM یا PM پایان"
                      value={end12.period}
                      onChange={(e) => updateEnd12(end12.hour12, end12.minute, e.target.value as 'AM' | 'PM')}
                      className="w-16 rounded-lg border border-slate-300 bg-white px-1.5 py-1.5 font-mono-tabular text-xs font-semibold dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      <option value="AM">AM</option>
                      <option value="PM">PM</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3" dir="ltr">
                <div>
                  <span className="mb-1 block text-right text-[11px] text-slate-500 dark:text-slate-400">شروع</span>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="ساعت شروع"
                      value={startHour24}
                      onChange={(e) => updateStart24(Number(e.target.value), startMinute)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-tabular text-xs dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      {HOURS_START_24.map((h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                    <span className="font-mono-tabular text-slate-400">:</span>
                    <select
                      aria-label="دقیقه شروع"
                      value={startMinute}
                      onChange={(e) => updateStart24(startHour24, Number(e.target.value))}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-tabular text-xs dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      {FIVE_MIN_STEPS.map((m) => (
                        <option key={m} value={m}>
                          {String(m).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="mb-1 block text-right text-[11px] text-slate-500 dark:text-slate-400">پایان</span>
                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="ساعت پایان"
                      value={endHour24}
                      onChange={(e) => updateEnd24(Number(e.target.value), endHour24 === 24 ? 0 : endMinute)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-tabular text-xs dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      {HOURS_END_24.map((h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                    <span className="font-mono-tabular text-slate-400">:</span>
                    <select
                      aria-label="دقیقه پایان"
                      disabled={endHour24 === 24}
                      value={endHour24 === 24 ? 0 : endMinute}
                      onChange={(e) => updateEnd24(endHour24, Number(e.target.value))}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 font-mono-tabular text-xs disabled:opacity-50 dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                    >
                      {FIVE_MIN_STEPS.map((m) => (
                        <option key={m} value={m}>
                          {String(m).padStart(2, '0')}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Color, Layer & Reminder */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                رنگ نوار
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PALETTE_LIST.map((c) => {
                  const selected = effectiveColor === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setColorOverride(c.id)}
                      aria-label={`رنگ ${c.labelFa}`}
                      aria-pressed={selected}
                      className={`h-6 w-6 rounded-full ${c.dotClass} transition-transform ${
                        selected ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-[#1E1F20]' : 'opacity-75 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="task-lane-select" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                لایه قرارگیری
              </label>
              <select
                id="task-lane-select"
                value={manualLane}
                onChange={(e) => setManualLane(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
              >
                <option value="auto">خودکار</option>
                {[0, 1, 2, 3, 4].map((l) => (
                  <option key={l} value={String(l)}>
                    لایه {toPersianDigits(l + 1)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-reminder-select" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                یادآور (نوتیفیکیشن)
              </label>
              <select
                id="task-reminder-select"
                value={reminderVal}
                onChange={(e) => setReminderVal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
              >
                <option value="none">بدون یادآور</option>
                <option value="0">سر ساعت شروع</option>
                <option value="5">۵ دقیقه قبل</option>
                <option value="10">۱۰ دقیقه قبل</option>
                <option value="15">۱۵ دقیقه قبل</option>
                <option value="30">۳۰ دقیقه قبل</option>
              </select>
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 p-3 dark:border-[#2D2E30]">
            <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-800 dark:text-slate-200">
              <input
                type="checkbox"
                checked={completed}
                onChange={(e) => setCompleted(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>این تسک تکمیل (کامپلیت) شده است</span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={trackInStats}
                onChange={(e) => setTrackInStats(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>
                <strong className="font-semibold text-slate-900 dark:text-white">
                  محاسبه زمان این تسک در گزارش ساعات
                </strong>
                <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
                  به صورت پیش‌فرض همه تسک‌ها محاسبه نمی‌شوند؛ فقط در صورت فعال‌سازی در آمار روز/هفته/ماه جمع می‌شوند.
                </span>
              </span>
            </label>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="task-notes-input" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              یادداشت (اختیاری)
            </label>
            <textarea
              id="task-notes-input"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="توضیحات تکمیلی..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
            />
          </div>

          {/* Actions */}
          <div className="mt-1 flex items-center justify-between gap-3">
            {editingTask ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingTask.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
                <span>حذف تسک</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#2D2E30]"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-[#8AB4F8] dark:text-slate-950 dark:hover:bg-[#A8C7FA]"
              >
                {editingTask ? 'ذخیره تغییرات' : 'افزودن تسک'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
