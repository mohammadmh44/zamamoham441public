import test from 'node:test';
import assert from 'node:assert/strict';
import {computeTrackedStats} from './analytics';
import type {CategoryItem, TaskItem} from '../types/timeline';

const categories: CategoryItem[] = [
  {id: 'cat-lang', name: 'زبان', color: 'emerald', trackByDefault: true},
  {id: 'cat-sleep', name: 'خواب', color: 'slate', trackByDefault: false},
];

const tasks: TaskItem[] = [
  // Untracked task (should NEVER be counted in totals)
  {
    id: 't1',
    title: 'خواب',
    date: '2026-11-20',
    startMin: 0,
    endMin: 480,
    categoryId: 'cat-sleep',
    completed: true,
    trackInStats: false,
  },
  // Tracked completed task today (1h)
  {
    id: 't2',
    title: 'زبان ۱',
    date: '2026-11-20',
    startMin: 600,
    endMin: 660,
    categoryId: 'cat-lang',
    completed: true,
    trackInStats: true,
  },
  // Tracked incomplete task today (1h)
  {
    id: 't3',
    title: 'زبان ۲',
    date: '2026-11-20',
    startMin: 720,
    endMin: 780,
    categoryId: 'cat-lang',
    completed: false,
    trackInStats: true,
  },
  // Tracked completed task earlier in same week (2h)
  {
    id: 't4',
    title: 'زبان ۳',
    date: '2026-11-18',
    startMin: 540,
    endMin: 660,
    categoryId: 'cat-lang',
    completed: true,
    trackInStats: true,
  },
];

test('computeTrackedStats excludes untracked tasks and sums day vs week accurately', () => {
  const dayStats = computeTrackedStats(tasks, categories, '2026-11-20', 'day');
  assert.equal(dayStats.trackedTasksCount, 2);
  assert.equal(dayStats.completedTasksCount, 1);
  assert.equal(dayStats.totalCompletedMinutes, 60);
  assert.equal(dayStats.totalPlannedMinutes, 120);

  const weekStats = computeTrackedStats(tasks, categories, '2026-11-20', 'week');
  assert.equal(weekStats.trackedTasksCount, 3);
  assert.equal(weekStats.completedTasksCount, 2);
  assert.equal(weekStats.totalCompletedMinutes, 180);
  assert.equal(weekStats.totalPlannedMinutes, 240);
  assert.equal(weekStats.byCategory[0]?.categoryName, 'زبان');
  assert.equal(weekStats.byCategory[0]?.completedMinutes, 180);
});
