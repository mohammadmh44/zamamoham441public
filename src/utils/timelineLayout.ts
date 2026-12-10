import type {PositionedTask, TaskItem} from '../types/timeline';
import {MINUTES_IN_DAY} from './timeUtils';

/**
 * Assigns non-overlapping lane indices to tasks on a single day.
 * Supports both automatic multi-layer packing AND optional manualLane overrides
 * (if a user explicitly pins a layer or prefers stacked parallel bars).
 */
export function computeTimelineLanes(tasks: TaskItem[]): {
  positioned: PositionedTask[];
  laneCount: number;
} {
  if (tasks.length === 0) {
    return {positioned: [], laneCount: 1};
  }

  const sorted = [...tasks].sort((a, b) => {
    if (a.startMin !== b.startMin) return a.startMin - b.startMin;
    return b.endMin - b.startMin - (a.endMin - a.startMin);
  });

  // Track the endMin of the last placed task in each lane
  const laneEndTimes: number[] = [];
  const assignments: Array<{task: TaskItem; lane: number}> = [];

  for (const task of sorted) {
    const safeStart = Math.max(0, Math.min(MINUTES_IN_DAY - 5, task.startMin));
    const safeEnd = Math.max(safeStart + 5, Math.min(MINUTES_IN_DAY, task.endMin));

    let chosenLane = -1;

    if (
      typeof task.manualLane === 'number' &&
      task.manualLane >= 0 &&
      (laneEndTimes[task.manualLane] === undefined || laneEndTimes[task.manualLane] <= safeStart)
    ) {
      chosenLane = task.manualLane;
    } else {
      for (let i = 0; i < laneEndTimes.length; i++) {
        if (laneEndTimes[i] <= safeStart) {
          chosenLane = i;
          break;
        }
      }
    }

    if (chosenLane === -1) {
      chosenLane = laneEndTimes.length;
    }

    while (laneEndTimes.length <= chosenLane) {
      laneEndTimes.push(0);
    }
    laneEndTimes[chosenLane] = safeEnd;
    assignments.push({task, lane: chosenLane});
  }

  const totalLanes = Math.max(1, laneEndTimes.length);

  const positioned: PositionedTask[] = assignments.map(({task, lane}) => {
    const safeStart = Math.max(0, Math.min(MINUTES_IN_DAY - 5, task.startMin));
    const safeEnd = Math.max(safeStart + 5, Math.min(MINUTES_IN_DAY, task.endMin));
    return {
      task,
      lane,
      totalLanes,
      startPct: (safeStart / MINUTES_IN_DAY) * 100,
      spanPct: ((safeEnd - safeStart) / MINUTES_IN_DAY) * 100,
    };
  });

  return {positioned, laneCount: totalLanes};
}
