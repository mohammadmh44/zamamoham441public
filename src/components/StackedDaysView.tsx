import React from 'react';
import type {
  CategoryItem,
  Orientation,
  TaskItem,
  TimeFormat,
  TimeGranularity,
} from '../types/timeline';
import {addDays, toPersianDigits} from '../utils/timeUtils';
import {TimelineGrid} from './TimelineGrid';

interface StackedDaysViewProps {
  anchorDateKey: string;
  daysCount: 3 | 5 | 7;
  tasks: TaskItem[];
  categories: CategoryItem[];
  orientation: Orientation;
  granularity: TimeGranularity;
  timeFormat: TimeFormat;
  zoom: number;
  onChangeZoom: (nextZoom: number) => void;
  onChangeDaysCount: (count: 3 | 5 | 7) => void;
  onCreateRange: (dateKey: string, startMin: number, endMin: number, initialLane?: number) => void;
  onUpdateTaskPosition: (
    taskId: string,
    newStartMin: number,
    newEndMin: number,
    newManualLane?: number,
    recordHistory?: boolean
  ) => void;
  onToggleComplete: (taskId: string) => void;
  onInspectTask: (taskId: string) => void;
}

export const StackedDaysView: React.FC<StackedDaysViewProps> = ({
  anchorDateKey,
  daysCount,
  tasks,
  categories,
  orientation,
  granularity,
  timeFormat,
  zoom,
  onChangeZoom,
  onChangeDaysCount,
  onCreateRange,
  onUpdateTaskPosition,
  onToggleComplete,
  onInspectTask,
}) => {
  const dayKeys = Array.from({length: daysCount}, (_, i) => addDays(anchorDateKey, i));

  return (
    <div className="flex flex-col gap-4" data-testid="stacked-days-view">
      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          نمایش {toPersianDigits(daysCount)} روز متوالی زیر هم
        </p>
        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#2D2E30] dark:bg-[#1E1F20]">
          {([3, 5, 7] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              onClick={() => onChangeDaysCount(cnt)}
              className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                daysCount === cnt
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-[#2D2E30] dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {toPersianDigits(cnt)} روز
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {dayKeys.map((dayKey, idx) => (
          <TimelineGrid
            key={dayKey}
            dateKey={dayKey}
            tasks={tasks}
            categories={categories}
            orientation={orientation}
            granularity={granularity}
            timeFormat={timeFormat}
            zoom={zoom}
            onChangeZoom={onChangeZoom}
            onCreateRange={onCreateRange}
            onUpdateTaskPosition={onUpdateTaskPosition}
            onToggleComplete={onToggleComplete}
            onInspectTask={onInspectTask}
            compactHeader
            showBoundaryNav={false}
            showZoomBar={idx === 0}
          />
        ))}
      </div>
    </div>
  );
};
