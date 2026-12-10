import React, {useMemo} from 'react';
import {Check, Plus} from 'lucide-react';
import type {CategoryItem, TaskItem} from '../types/timeline';
import {TASK_COLORS} from '../utils/colors';
import {
  formatDurationCompact,
  formatPersianDate,
  getMonthGridDates,
  toDateKey,
  toPersianDigits,
} from '../utils/timeUtils';

interface MonthViewProps {
  anchorDateKey: string;
  tasks: TaskItem[];
  categories: CategoryItem[];
  onSelectDay: (dateKey: string) => void;
  onQuickCreateForDay: (dateKey: string) => void;
  onEditTask: (taskId: string) => void;
}

const WEEKDAY_HEADERS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'];

export const MonthView: React.FC<MonthViewProps> = ({
  anchorDateKey,
  tasks,
  categories,
  onSelectDay,
  onQuickCreateForDay,
  onEditTask,
}) => {
  const {monthLabel, cells} = useMemo(() => getMonthGridDates(anchorDateKey), [anchorDateKey]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const todayKey = toDateKey(new Date());

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const t of tasks) {
      const list = map.get(t.date) ?? [];
      list.push(t);
      map.set(t.date, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.startMin - b.startMin);
    }
    return map;
  }, [tasks]);

  return (
    <div
      data-testid="month-view"
      className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-[#2D2E30] dark:bg-[#131314]"
    >
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-4 py-2.5 dark:border-[#2D2E30] dark:bg-[#171819]">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-[#E3E3E3]">{monthLabel}</h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          برای مشاهده تایم‌لاین روزانه روی هر روز کلیک کنید
        </span>
      </div>

      {/* Weekday header */}
      <div className="grid grid-cols-7 border-b border-slate-200 dark:border-[#2D2E30]">
        {WEEKDAY_HEADERS.map((wd) => (
          <div
            key={wd}
            className="border-l border-slate-200 py-2 text-center text-xs font-medium text-slate-500 last:border-l-0 dark:border-[#2D2E30] dark:text-slate-400"
          >
            {wd}
          </div>
        ))}
      </div>

      {/* 42-day grid */}
      <div className="grid grid-cols-7">
        {cells.map((cell) => {
          const dayTasks = tasksByDate.get(cell.dateKey) ?? [];
          const pDate = formatPersianDate(cell.dateKey);
          const isToday = cell.dateKey === todayKey;
          const isSelected = cell.dateKey === anchorDateKey;

          return (
            <div
              key={cell.dateKey}
              className={`group flex min-h-[116px] flex-col border-b border-l border-slate-200 p-2 transition-colors last:border-l-0 dark:border-[#2D2E30] ${
                !cell.inCurrentMonth ? 'bg-slate-50/50 opacity-50 dark:bg-[#101112]' : ''
              } ${isSelected ? 'bg-blue-500/5 dark:bg-[#8AB4F8]/5' : ''}`}
            >
              <div className="mb-1.5 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => onSelectDay(cell.dateKey)}
                  className={`flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-xs font-semibold tabular-nums transition-colors ${
                    isToday
                      ? 'bg-blue-600 text-white dark:bg-[#8AB4F8] dark:text-slate-950'
                      : 'text-slate-700 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-[#2D2E30]'
                  }`}
                >
                  {pDate.dayNumber}
                </button>
                <button
                  type="button"
                  onClick={() => onQuickCreateForDay(cell.dateKey)}
                  aria-label={`افزودن تسک در ${pDate.short}`}
                  className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:bg-slate-100 hover:text-slate-700 group-hover:opacity-100 focus-visible:opacity-100 dark:hover:bg-[#2D2E30] dark:hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex flex-1 flex-col gap-1 overflow-hidden">
                {dayTasks.slice(0, 3).map((t) => {
                  const cat = categoryMap.get(t.categoryId);
                  const palette = TASK_COLORS[t.colorOverride ?? cat?.color ?? 'blue'];
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => onEditTask(t.id)}
                      className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-right text-[11px] ${palette.bgClass} ${palette.borderClass} ${palette.textClass} ${
                        t.completed ? 'opacity-60' : ''
                      }`}
                    >
                      {t.completed && <Check className="h-2.5 w-2.5 shrink-0" />}
                      <span className={`truncate font-medium ${t.completed ? 'line-through' : ''}`}>
                        {t.title}
                      </span>
                      <span className="mr-auto shrink-0 font-mono-tabular text-[10px] opacity-75" dir="ltr">
                        {formatDurationCompact(t.endMin - t.startMin)}
                      </span>
                    </button>
                  );
                })}
                {dayTasks.length > 3 && (
                  <button
                    type="button"
                    onClick={() => onSelectDay(cell.dateKey)}
                    className="text-right text-[11px] font-medium text-blue-600 hover:underline dark:text-[#8AB4F8]"
                  >
                    + {toPersianDigits(dayTasks.length - 3)} تسک دیگر
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
