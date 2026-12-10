import test from 'node:test';
import assert from 'node:assert/strict';
import {computeTimelineLanes} from './timelineLayout';
import type {TaskItem} from '../types/timeline';

const baseTask = (id: string, startMin: number, endMin: number, manualLane?: number): TaskItem => ({
  id,
  title: `Task ${id}`,
  date: '2026-11-20',
  startMin,
  endMin,
  categoryId: 'cat-lang',
  completed: false,
  trackInStats: false,
  manualLane,
});

test('computeTimelineLanes packs overlapping tasks into separate parallel layers', () => {
  const tasks = [
    baseTask('class', 600, 720), // 10:00 - 12:00
    baseTask('lang', 600, 720),  // 10:00 - 12:00 (same time!)
    baseTask('lunch', 720, 780), // 12:00 - 13:00 (back to lane 0)
  ];
  const {positioned, laneCount} = computeTimelineLanes(tasks);
  assert.equal(laneCount, 2);
  const classPos = positioned.find((p) => p.task.id === 'class');
  const langPos = positioned.find((p) => p.task.id === 'lang');
  const lunchPos = positioned.find((p) => p.task.id === 'lunch');
  assert.equal(classPos?.lane, 0);
  assert.equal(langPos?.lane, 1);
  assert.equal(lunchPos?.lane, 0);
  assert.equal(classPos?.startPct, (600 / 1440) * 100);
});

test('computeTimelineLanes handles three simultaneous tasks and manualLane', () => {
  const tasks = [
    baseTask('a', 600, 700),
    baseTask('b', 630, 720),
    baseTask('c', 645, 690, 2),
  ];
  const {positioned, laneCount} = computeTimelineLanes(tasks);
  assert.equal(laneCount, 3);
  assert.equal(positioned.find((p) => p.task.id === 'c')?.lane, 2);
});
