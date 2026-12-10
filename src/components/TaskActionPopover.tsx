import React, {useEffect, useState} from 'react';
import {
  Bell,
  CalendarPlus,
  Check,
  Copy,
  Edit2,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import type {CategoryItem, RepeatMode, TaskItem, TimeFormat} from '../types/timeline';
import {TASK_COLORS} from '../utils/colors';
import {
  formatDurationCompact,
  formatDurationFa,
  formatMinutesToTime,
  formatPersianDate,
  toPersianDigits,
} from '../utils/timeUtils';

interface TaskActionPopoverProps {
  task: TaskItem | null;
  category?: CategoryItem;
  timeFormat: TimeFormat;
  onClose: () => void;
  onToggleComplete: (taskId: string) => void;
  onEdit: (taskId: string) => void;
  onDelete: (taskId: string) => void;
  onCopyTomorrow: (task: TaskItem) => void;
  onRepeatTask: (task: TaskItem, mode: RepeatMode, count: number) => void;
}

export const TaskActionPopover: React.FC<TaskActionPopoverProps> = ({
  task,
  category,
  timeFormat,
  onClose,
  onToggleComplete,
  onEdit,
  onDelete,
  onCopyTomorrow,
  onRepeatTask,
}) => {
  const [repeatOpen, setRepeatOpen] = useState(false);
  const [customDays, setCustomDays] = useState(7);

  useEffect(() => {
    setRepeatOpen(false);
  }, [task?.id]);

  useEffect(() => {
    if (!task) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [task, onClose]);

  if (!task) return null;

  const palette = TASK_COLORS[task.colorOverride ?? category?.color ?? 'blue'];
  const dur = Math.max(5, task.endMin - task.startMin);
  const pDate = formatPersianDate(task.date);
  const timeText = `${formatMinutesToTime(task.startMin, timeFormat)} – ${formatMinutesToTime(task.endMin, timeFormat, true)}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`اقدامات تسک ${task.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#323437] dark:bg-[#1E1F20]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Colored Header Strip */}
        <div className={`flex items-start justify-between gap-3 px-4 py-3.5 ${palette.bgClass} ${palette.textClass}`}>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium opacity-85">{category?.name ?? 'سایر'}</span>
              {task.reminderMinutes != null && (
                <span className="inline-flex items-center gap-1 rounded bg-black/20 px-1.5 py-0.5 text-[10px]">
                  <Bell className="h-3 w-3" />
                  {task.reminderMinutes === 0 ? 'سر ساعت' : `${toPersianDigits(task.reminderMinutes)}د قبل`}
                </span>
              )}
            </div>
            <h3 className={`mt-1 text-base font-bold leading-snug ${task.completed ? 'line-through opacity-80' : ''}`}>
              {task.title}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs opacity-90">
              <span>{pDate.full}</span>
              <span>·</span>
              <span className="font-mono-tabular" dir="ltr">
                {timeText}
              </span>
              <span>·</span>
              <span className="font-mono-tabular font-semibold" dir="ltr">
                {formatDurationCompact(dur)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg bg-black/15 p-1.5 text-white transition-colors hover:bg-black/30"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3 p-4">
          {task.notes && (
            <p className="rounded-lg bg-slate-100 px-3 py-2 text-xs leading-relaxed text-slate-700 dark:bg-[#161718] dark:text-slate-300">
              {task.notes}
            </p>
          )}

          {/* Primary Action Grid */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onToggleComplete(task.id);
                onClose();
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                task.completed
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-[#35373A] dark:bg-[#252729] dark:text-slate-100 dark:hover:bg-[#2F3134]'
              }`}
            >
              <Check className="h-4 w-4" />
              <span>{task.completed ? 'لغو تکمیل' : 'تکمیل تسک'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(task.id);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 dark:border-[#35373A] dark:bg-[#252729] dark:text-slate-100 dark:hover:bg-[#2F3134]"
            >
              <Edit2 className="h-4 w-4" />
              <span>ویرایش</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCopyTomorrow(task);
                onClose();
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-500/20 dark:text-[#8AB4F8]"
            >
              <Copy className="h-4 w-4" />
              <span>کپی به فردا</span>
            </button>

            <button
              type="button"
              onClick={() => setRepeatOpen((v) => !v)}
              aria-expanded={repeatOpen}
              className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                repeatOpen
                  ? 'border-violet-500 bg-violet-500/15 text-violet-700 dark:text-violet-300'
                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-[#35373A] dark:bg-[#252729] dark:text-slate-100 dark:hover:bg-[#2F3134]'
              }`}
            >
              <Repeat className="h-4 w-4" />
              <span>تکرار (Repeat)</span>
            </button>
          </div>

          {/* Google-Calendar Style Repeat Options */}
          {repeatOpen && (
            <div className="flex flex-col gap-2 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  تکرار خودکار در روزهای آینده
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  مدت: {formatDurationFa(dur)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onRepeatTask(task, 'daily', 7);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-medium text-slate-800 hover:bg-slate-100 dark:border-[#3C4043] dark:bg-[#161718] dark:text-slate-200 dark:hover:bg-[#262729]"
                >
                  <CalendarPlus className="h-3.5 w-3.5 text-violet-500" />
                  <span>هر روز (۷ روز)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onRepeatTask(task, 'weekly', 4);
                    onClose();
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-medium text-slate-800 hover:bg-slate-100 dark:border-[#3C4043] dark:bg-[#161718] dark:text-slate-200 dark:hover:bg-[#262729]"
                >
                  <Repeat className="h-3.5 w-3.5 text-violet-500" />
                  <span>هر هفته (۴ هفته)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onRepeatTask(task, 'month', 31);
                    onClose();
                  }}
                  className="col-span-2 flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-medium text-slate-800 hover:bg-slate-100 dark:border-[#3C4043] dark:bg-[#161718] dark:text-slate-200 dark:hover:bg-[#262729]"
                >
                  <span>تکرار روزانه تا پایان این ماه</span>
                </button>
              </div>

              <div className="mt-1 flex items-center gap-2 border-t border-slate-200/70 pt-2 dark:border-[#2D2E30]">
                <label htmlFor="repeat-custom-days" className="text-[11px] text-slate-600 dark:text-slate-400">
                  تکرار روزانه به تعداد:
                </label>
                <input
                  id="repeat-custom-days"
                  type="number"
                  min={1}
                  max={60}
                  value={customDays}
                  onChange={(e) => setCustomDays(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                  className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center font-mono-tabular text-xs dark:border-[#3C4043] dark:bg-[#131314] dark:text-white"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => {
                    onRepeatTask(task, 'daily', customDays);
                    onClose();
                  }}
                  className="mr-auto rounded-lg bg-violet-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-violet-700"
                >
                  اعمال
                </button>
              </div>
            </div>
          )}

          {/* Delete */}
          <button
            type="button"
            onClick={() => {
              onDelete(task.id);
              onClose();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/35 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-500/10 dark:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
            <span>حذف تسک</span>
          </button>
        </div>
      </div>
    </div>
  );
};
