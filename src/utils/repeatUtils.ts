import type {RepeatMode, TaskItem} from '../types/timeline';
import {addDays, getPersianMonthKey} from './timeUtils';

export function generateRepeatedTasks(
  source: TaskItem,
  mode: RepeatMode,
  count: number = 7
): TaskItem[] {
  const safeCount = Math.max(1, Math.min(60, count));
  const targetDates: string[] = [];

  if (mode === 'tomorrow') {
    targetDates.push(addDays(source.date, 1));
  } else if (mode === 'daily') {
    for (let i = 1; i <= safeCount; i++) {
      targetDates.push(addDays(source.date, i));
    }
  } else if (mode === 'weekly') {
    for (let i = 1; i <= safeCount; i++) {
      targetDates.push(addDays(source.date, i * 7));
    }
  } else if (mode === 'month') {
    const startMonth = getPersianMonthKey(source.date);
    for (let i = 1; i <= 31; i++) {
      const nextDate = addDays(source.date, i);
      if (getPersianMonthKey(nextDate) !== startMonth) break;
      targetDates.push(nextDate);
    }
  }

  return targetDates.map((dateKey, idx) => ({
    ...source,
    id: `task-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    date: dateKey,
    completed: false,
  }));
}
