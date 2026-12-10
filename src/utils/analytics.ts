import type {CategoryItem, CategoryStatSummary, StatsPeriodSummary, TaskItem} from '../types/timeline';
import {getPersianMonthKey, getWeekDateKeys} from './timeUtils';

export type StatsPeriod = 'day' | 'week' | 'month';

/**
 * Filter tasks belonging to a given period relative to `anchorDateKey`
 * AND strictly respecting opt-in tracking (`task.trackInStats === true`).
 */
export function computeTrackedStats(
  tasks: TaskItem[],
  categories: CategoryItem[],
  anchorDateKey: string,
  period: StatsPeriod
): StatsPeriodSummary {
  const weekSet = period === 'week' ? new Set(getWeekDateKeys(anchorDateKey)) : null;
  const monthKey = period === 'month' ? getPersianMonthKey(anchorDateKey) : null;

  const matchingTasks = tasks.filter((t) => {
    if (!t.trackInStats) return false;
    if (period === 'day') return t.date === anchorDateKey;
    if (period === 'week' && weekSet) return weekSet.has(t.date);
    if (period === 'month' && monthKey) return getPersianMonthKey(t.date) === monthKey;
    return false;
  });

  const catMap = new Map<string, CategoryItem>(categories.map((c) => [c.id, c]));
  const summaryByCat = new Map<string, CategoryStatSummary>();

  let totalCompletedMinutes = 0;
  let totalPlannedMinutes = 0;
  let completedTasksCount = 0;

  for (const task of matchingTasks) {
    const duration = Math.max(0, task.endMin - task.startMin);
    totalPlannedMinutes += duration;
    if (task.completed) {
      totalCompletedMinutes += duration;
      completedTasksCount += 1;
    }

    const cat = catMap.get(task.categoryId);
    const catId = cat ? cat.id : 'uncategorized';
    const existing = summaryByCat.get(catId) ?? {
      categoryId: catId,
      categoryName: cat ? cat.name : 'سایر',
      color: cat ? cat.color : 'slate',
      completedMinutes: 0,
      plannedMinutes: 0,
      completedCount: 0,
      totalCount: 0,
    };

    existing.plannedMinutes += duration;
    existing.totalCount += 1;
    if (task.completed) {
      existing.completedMinutes += duration;
      existing.completedCount += 1;
    }

    summaryByCat.set(catId, existing);
  }

  const byCategory = Array.from(summaryByCat.values()).sort(
    (a, b) => b.completedMinutes - a.completedMinutes || b.plannedMinutes - a.plannedMinutes
  );

  return {
    totalCompletedMinutes,
    totalPlannedMinutes,
    completedTasksCount,
    trackedTasksCount: matchingTasks.length,
    byCategory,
  };
}
