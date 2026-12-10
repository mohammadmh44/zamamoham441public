import React, {useMemo, useState} from 'react';
import {BarChart2, Edit2, Plus} from 'lucide-react';
import type {CategoryItem, TaskItem} from '../types/timeline';
import {computeTrackedStats, type StatsPeriod} from '../utils/analytics';
import {TASK_COLORS} from '../utils/colors';
import {formatDurationFa, toPersianDigits} from '../utils/timeUtils';

interface StatsSidebarProps {
  tasks: TaskItem[];
  categories: CategoryItem[];
  anchorDateKey: string;
  onAddCategory: () => void;
  onEditCategory: (category: CategoryItem) => void;
}

export const StatsSidebar: React.FC<StatsSidebarProps> = ({
  tasks,
  categories,
  anchorDateKey,
  onAddCategory,
  onEditCategory,
}) => {
  const [period, setPeriod] = useState<StatsPeriod>('week');

  const stats = useMemo(
    () => computeTrackedStats(tasks, categories, anchorDateKey, period),
    [tasks, categories, anchorDateKey, period]
  );

  const periodLabels: Record<StatsPeriod, string> = {
    day: 'امروز',
    week: 'این هفته',
    month: 'این ماه',
  };

  return (
    <aside
      data-testid="stats-sidebar"
      className="flex w-full flex-col gap-5 rounded-xl border border-slate-200 bg-white p-4 lg:w-80 lg:shrink-0 dark:border-[#2D2E30] dark:bg-[#1B1C1D]"
    >
      {/* Opt-in Time Tracker Section */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart2 className="h-4 w-4 text-blue-600 dark:text-[#8AB4F8]" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">گزارش ساعات انتخابی</h2>
          </div>
        </div>

        {/* Period Switcher */}
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2D2E30] dark:bg-[#131314]">
          {(['day', 'week', 'month'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={`whitespace-nowrap rounded-md py-1.5 text-xs font-medium transition-colors ${
                period === p
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-[#2D2E30] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {periodLabels[p]}
            </button>
          ))}
        </div>

        {/* Summary Numbers */}
        <div className="border-b border-slate-200 pb-3 dark:border-[#2D2E30]">
          <div className="flex items-baseline justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">مجموع تکمیل‌شده</span>
            <span data-testid="stats-completed-total" className="text-base font-bold text-slate-900 dark:text-white">
              {stats.totalCompletedMinutes > 0 ? formatDurationFa(stats.totalCompletedMinutes) : '۰ دقیقه'}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>برنامه‌ریزی‌شده (انتخابی)</span>
            <span className="tabular-nums">
              {stats.totalPlannedMinutes > 0 ? formatDurationFa(stats.totalPlannedMinutes) : '۰ دقیقه'} ·{' '}
              {toPersianDigits(stats.completedTasksCount)} از {toPersianDigits(stats.trackedTasksCount)} تسک
            </span>
          </div>
        </div>

        {/* Category breakdown */}
        {stats.byCategory.length === 0 ? (
          <p className="py-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            هیچ تسکی با گزینه «محاسبه در گزارش» در {periodLabels[period]} ثبت نشده است.
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {stats.byCategory.map((item) => {
              const palette = TASK_COLORS[item.color];
              const pct =
                item.plannedMinutes > 0
                  ? Math.min(100, Math.round((item.completedMinutes / item.plannedMinutes) * 100))
                  : 0;
              return (
                <li key={item.categoryId} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${palette.dotClass}`} />
                      <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                        {item.categoryName}
                      </span>
                    </div>
                    <span className="shrink-0 font-medium text-slate-700 dark:text-slate-200">
                      {item.completedMinutes > 0 ? formatDurationFa(item.completedMinutes) : '۰ دقیقه'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#2D2E30]">
                    <div
                      style={{width: `${pct}%`}}
                      className={`h-full rounded-full transition-all ${palette.dotClass}`}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {toPersianDigits(item.completedCount)} از {toPersianDigits(item.totalCount)} تسک تکمیل‌شده
                    </span>
                    <span className="tabular-nums">کل: {formatDurationFa(item.plannedMinutes)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <hr className="border-slate-200 dark:border-[#2D2E30]" />

      {/* Category Memory Manager */}
      <section className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">دسته‌بندی‌ها</h3>
          <button
            type="button"
            onClick={onAddCategory}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 hover:bg-blue-500/10 dark:text-[#8AB4F8]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>دسته جدید</span>
          </button>
        </div>

        <ul className="flex flex-col gap-1">
          {categories.map((cat) => {
            const palette = TASK_COLORS[cat.color];
            return (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => onEditCategory(cat)}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-right text-xs transition-colors hover:bg-slate-100 dark:hover:bg-[#262729]"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${palette.dotClass}`} />
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{cat.name}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{cat.trackByDefault ? 'محاسبه خودکار' : 'اختیاری'}</span>
                    <Edit2 className="h-3.5 w-3.5 opacity-85" />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </aside>
  );
};
