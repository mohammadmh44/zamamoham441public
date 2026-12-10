import React, {useMemo} from 'react';
import {Check} from 'lucide-react';
import type {
  CategoryItem,
  Orientation,
  TaskItem,
  TimeFormat,
  TimeGranularity,
} from '../types/timeline';
import {TASK_COLORS} from '../utils/colors';
import {computeTimelineLanes} from '../utils/timelineLayout';
import {
  formatDurationCompact,
  formatHourAxisLabel,
  formatPersianDate,
  getWeekDateKeys,
  MINUTES_IN_DAY,
  toDateKey,
} from '../utils/timeUtils';

interface WeekViewProps {
  anchorDateKey: string;
  tasks: TaskItem[];
  categories: CategoryItem[];
  orientation: Orientation;
  granularity: TimeGranularity;
  timeFormat: TimeFormat;
  onSelectDay: (dateKey: string) => void;
  onCreateRange: (dateKey: string, startMin: number, endMin: number, initialLane?: number) => void;
  onToggleComplete: (taskId: string) => void;
  onEditTask: (taskId: string) => void;
}

export const WeekView: React.FC<WeekViewProps> = ({
  anchorDateKey,
  tasks,
  categories,
  orientation,
  timeFormat,
  onSelectDay,
  onCreateRange,
  onToggleComplete,
  onEditTask,
}) => {
  const weekDays = useMemo(() => getWeekDateKeys(anchorDateKey), [anchorDateKey]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const todayKey = toDateKey(new Date());

  const hours = Array.from({length: 25}, (_, i) => i * 60);

  if (orientation === 'horizontal') {
    // Shared horizontal 00:00..24:00 ruler across 7 stacked day rows
    return (
      <div
        data-testid="week-view"
        className="overflow-auto rounded-xl border border-slate-200 bg-white dark:border-[#2D2E30] dark:bg-[#131314]"
      >
        <div className="min-w-[1280px]">
          {/* Ruler row */}
          <div className="flex border-b border-slate-200 bg-slate-50/70 dark:border-[#2D2E30] dark:bg-[#171819]">
            <div className="w-36 shrink-0 border-l border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 dark:border-[#2D2E30] dark:text-slate-300">
              روزهای هفته
            </div>
            <div className="relative flex-1 h-9" dir="ltr">
              {hours.map((m) => (
                <span
                  key={m}
                  style={{left: `${(m / MINUTES_IN_DAY) * 100}%`}}
                  className={`whitespace-nowrap absolute top-1/2 -translate-y-1/2 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 ${
                    m === 0 ? 'translate-x-1' : m === MINUTES_IN_DAY ? '-translate-x-full pr-1' : '-translate-x-1/2'
                  }`}
                >
                  {formatHourAxisLabel(m, timeFormat)}
                </span>
              ))}
            </div>
          </div>

          {/* 7 Day rows */}
          {weekDays.map((dayKey) => {
            const dayTasks = tasks.filter((t) => t.date === dayKey);
            const {positioned, laneCount} = computeTimelineLanes(dayTasks);
            const pDate = formatPersianDate(dayKey);
            const isToday = dayKey === todayKey;
            const rowHeight = Math.max(60, laneCount * 40 + 12);

            return (
              <div
                key={dayKey}
                className="flex border-b border-slate-200 last:border-b-0 dark:border-[#2D2E30]"
              >
                <button
                  type="button"
                  onClick={() => onSelectDay(dayKey)}
                  className={`flex w-36 shrink-0 flex-col justify-center border-l border-slate-200 px-3 py-2 text-right transition-colors hover:bg-slate-50 dark:border-[#2D2E30] dark:hover:bg-[#1E1F20] ${
                    isToday ? 'bg-blue-500/10 dark:bg-[#8AB4F8]/10' : ''
                  }`}
                >
                  <span
                    className={`text-xs font-semibold ${
                      isToday ? 'text-blue-600 dark:text-[#8AB4F8]' : 'text-slate-900 dark:text-[#E3E3E3]'
                    }`}
                  >
                    {pDate.weekday}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">{pDate.short}</span>
                </button>

                <div
                  dir="ltr"
                  style={{height: `${rowHeight}px`}}
                  onDoubleClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                    const start = Math.floor((ratio * MINUTES_IN_DAY) / 15) * 15;
                    onCreateRange(dayKey, start, Math.min(MINUTES_IN_DAY, start + 60));
                  }}
                  className="relative flex-1 bg-white dark:bg-[#131314]"
                >
                  {hours.slice(1, -1).map((m) => (
                    <div
                      key={m}
                      style={{left: `${(m / MINUTES_IN_DAY) * 100}%`}}
                      className="pointer-events-none absolute top-0 bottom-0 border-l border-slate-100 dark:border-[#202124]"
                    />
                  ))}

                  {positioned.map((pos) => {
                    const {task, lane, startPct, spanPct} = pos;
                    const cat = categoryMap.get(task.categoryId);
                    const palette = TASK_COLORS[task.colorOverride ?? cat?.color ?? 'blue'];
                    const dur = formatDurationCompact(task.endMin - task.startMin);

                    return (
                      <div
                        key={task.id}
                        style={{
                          left: `${startPct}%`,
                          width: `max(20px, ${spanPct}%)`,
                          top: `${lane * 40 + 6}px`,
                          height: '32px',
                        }}
                        className={`absolute flex items-center gap-1 overflow-hidden rounded-md border px-2 ${palette.bgClass} ${palette.borderClass} ${palette.textClass} ${
                          task.completed ? 'opacity-60' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleComplete(task.id)}
                          aria-label={task.completed ? `لغو تکمیل ${task.title}` : `تکمیل ${task.title}`}
                          className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                            task.completed ? `${palette.dotClass} border-transparent text-slate-950` : 'border-current/45'
                          }`}
                        >
                          {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTask(task.id)}
                          dir="rtl"
                          className="flex min-w-0 flex-1 items-center gap-1 text-right text-[11px] font-medium"
                        >
                          <span className={`truncate ${task.completed ? 'line-through' : ''}`}>{task.title}</span>
                          <span className="shrink-0 font-mono-tabular opacity-75" dir="ltr">
                            {dur}
                          </span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Vertical Week View (Google Calendar 7 columns)
  return (
    <div
      data-testid="week-view"
      className="overflow-auto rounded-xl border border-slate-200 bg-white dark:border-[#2D2E30] dark:bg-[#131314]"
    >
      <div className="min-w-[980px]">
        {/* Day column headers */}
        <div className="flex border-b border-slate-200 bg-slate-50/70 dark:border-[#2D2E30] dark:bg-[#171819]">
          <div className="w-14 shrink-0 border-l border-slate-200 dark:border-[#2D2E30]" />
          {weekDays.map((dayKey) => {
            const pDate = formatPersianDate(dayKey);
            const isToday = dayKey === todayKey;
            return (
              <button
                key={dayKey}
                type="button"
                onClick={() => onSelectDay(dayKey)}
                className={`flex flex-1 flex-col items-center justify-center border-l border-slate-200 py-2.5 transition-colors hover:bg-slate-100 dark:border-[#2D2E30] dark:hover:bg-[#222325] ${
                  isToday ? 'bg-blue-500/10 dark:bg-[#8AB4F8]/10' : ''
                }`}
              >
                <span className="text-[11px] text-slate-500 dark:text-slate-400">{pDate.weekday}</span>
                <span
                  className={`mt-0.5 text-sm font-semibold ${
                    isToday ? 'text-blue-600 dark:text-[#8AB4F8]' : 'text-slate-900 dark:text-[#E3E3E3]'
                  }`}
                >
                  {pDate.short}
                </span>
              </button>
            );
          })}
        </div>

        {/* 24h vertical grid */}
        <div className="flex max-h-[620px] overflow-y-auto">
          <div className="flex w-full h-[1080px]">
          {/* Time axis */}
          <div className="relative w-14 shrink-0 border-l border-slate-200 bg-slate-50/60 dark:border-[#2D2E30] dark:bg-[#171819]">
            {hours.map((m) => (
              <span
                key={m}
                style={{top: `${(m / MINUTES_IN_DAY) * 100}%`}}
                className={`whitespace-nowrap absolute left-1/2 -translate-x-1/2 font-mono-tabular text-[10px] text-slate-500 dark:text-slate-400 ${
                  m === 0 ? 'translate-y-0.5' : m === MINUTES_IN_DAY ? '-translate-y-full' : '-translate-y-1/2'
                }`}
              >
                {formatHourAxisLabel(m, timeFormat)}
              </span>
            ))}
          </div>

          {weekDays.map((dayKey) => {
            const dayTasks = tasks.filter((t) => t.date === dayKey);
            const {positioned} = computeTimelineLanes(dayTasks);

            return (
              <div
                key={dayKey}
                onDoubleClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const ratio = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                  const start = Math.floor((ratio * MINUTES_IN_DAY) / 15) * 15;
                  onCreateRange(dayKey, start, Math.min(MINUTES_IN_DAY, start + 60));
                }}
                className="relative flex-1 border-l border-slate-200 dark:border-[#2D2E30]"
              >
                {hours.slice(1, -1).map((m) => (
                  <div
                    key={m}
                    style={{top: `${(m / MINUTES_IN_DAY) * 100}%`}}
                    className="pointer-events-none absolute left-0 right-0 border-t border-slate-100 dark:border-[#202124]"
                  />
                ))}

                {positioned.map((pos) => {
                  const {task, lane, totalLanes, startPct, spanPct} = pos;
                  const cat = categoryMap.get(task.categoryId);
                  const palette = TASK_COLORS[task.colorOverride ?? cat?.color ?? 'blue'];
                  const dur = formatDurationCompact(task.endMin - task.startMin);

                  return (
                    <div
                      key={task.id}
                      style={{
                        top: `${startPct}%`,
                        height: `max(22px, ${spanPct}%)`,
                        left: `${(lane / totalLanes) * 100}%`,
                        width: `calc(${100 / totalLanes}% - 3px)`,
                      }}
                      className={`absolute flex items-start gap-1 overflow-hidden rounded-md border px-1.5 py-1 ${palette.bgClass} ${palette.borderClass} ${palette.textClass} ${
                        task.completed ? 'opacity-60' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleComplete(task.id)}
                        aria-label={task.completed ? `لغو تکمیل ${task.title}` : `تکمیل ${task.title}`}
                        className={`mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                          task.completed ? `${palette.dotClass} border-transparent text-slate-950` : 'border-current/45'
                        }`}
                      >
                        {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTask(task.id)}
                        className="flex min-w-0 flex-1 flex-col items-start text-right text-[11px] font-medium leading-tight"
                      >
                        <span className={`w-full truncate ${task.completed ? 'line-through' : ''}`}>{task.title}</span>
                        <span className="font-mono-tabular text-[10px] opacity-75" dir="ltr">
                          {dur}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
};
