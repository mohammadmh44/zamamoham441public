import React, {useState} from 'react';
import {BarChart2, Check} from 'lucide-react';
import type {CategoryItem, Orientation, PositionedTask, TimeFormat} from '../types/timeline';
import {TASK_COLORS} from '../utils/colors';
import {formatDurationCompact, formatMinutesToTime} from '../utils/timeUtils';

interface TaskBarProps {
  positioned: PositionedTask;
  orientation: Orientation;
  timeFormat: TimeFormat;
  category?: CategoryItem;
  isDragging?: boolean;
  onToggleComplete: (taskId: string) => void;
  onInspect: (taskId: string) => void;
  onStartMove: (e: React.PointerEvent, taskId: string) => void;
  onStartResizeStart: (e: React.PointerEvent, taskId: string) => void;
  onStartResizeEnd: (e: React.PointerEvent, taskId: string) => void;
}

export const TaskBar: React.FC<TaskBarProps> = ({
  positioned,
  orientation,
  timeFormat,
  category,
  isDragging = false,
  onToggleComplete,
  onInspect,
  onStartMove,
  onStartResizeStart,
  onStartResizeEnd,
}) => {
  const [hovered, setHovered] = useState(false);
  const {task, lane, totalLanes, startPct, spanPct} = positioned;
  const colorId = task.colorOverride ?? category?.color ?? 'blue';
  const palette = TASK_COLORS[colorId];
  const durationMins = Math.max(5, task.endMin - task.startMin);
  const compactDuration = formatDurationCompact(durationMins);
  const timeRange = `${formatMinutesToTime(task.startMin, timeFormat)} – ${formatMinutesToTime(task.endMin, timeFormat, true)}`;

  const style: React.CSSProperties =
    orientation === 'horizontal'
      ? {
          left: `${startPct}%`,
          width: `max(26px, ${spanPct}%)`,
          top: `${lane * 56 + 6}px`,
          height: '46px',
        }
      : {
          top: `${startPct}%`,
          height: `max(24px, ${spanPct}%)`,
          left: `${(lane / totalLanes) * 100}%`,
          width: `calc(${100 / totalLanes}% - 4px)`,
          marginLeft: '2px',
        };

  return (
    <div
      data-testid={`task-bar-${task.id}`}
      data-task-id={task.id}
      style={style}
      title={`${task.title} (${timeRange} · ${compactDuration})`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={(e) => {
        if ((e.target as HTMLElement).closest('[data-complete-btn="true"]')) return;
        onStartMove(e, task.id);
      }}
      className={`group absolute select-none rounded-lg border shadow-sm transition-shadow ${palette.bgClass} ${palette.borderClass} ${palette.textClass} ${
        isDragging ? 'z-30 shadow-xl ring-2 ring-white/90 cursor-grabbing' : 'z-10 hover:z-30 hover:shadow-md cursor-grab'
      } ${task.completed ? 'opacity-65' : ''}`}
    >
      {/* Floating Full-Title Tooltip on Hover */}
      {hovered && !isDragging && (
        <div
          dir="rtl"
          role="tooltip"
          className="pointer-events-none absolute bottom-full right-0 z-50 mb-1.5 w-max max-w-[260px] rounded-lg border border-slate-700 bg-slate-950/95 px-2.5 py-1.5 text-right text-[11px] text-white shadow-xl"
        >
          <div className="font-bold leading-snug break-words">{task.title}</div>
          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-300">
            <span>{category?.name ?? 'سایر'}</span>
            <span>·</span>
            <span className="font-mono-tabular" dir="ltr">
              {timeRange} ({compactDuration})
            </span>
          </div>
        </div>
      )}

      {/* Start resize handle */}
      <div
        role="separator"
        aria-label={`تغییر زمان شروع ${task.title}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          onStartResizeStart(e, task.id);
        }}
        className={
          orientation === 'horizontal'
            ? 'absolute left-0 top-0 bottom-0 w-2.5 cursor-ew-resize rounded-l-lg hover:bg-white/30'
            : 'absolute top-0 left-0 right-0 h-2.5 cursor-ns-resize rounded-t-lg hover:bg-white/30'
        }
      />

      {/* Inner Content */}
      <div
        dir="rtl"
        className={`flex h-full w-full gap-1.5 overflow-hidden px-1.5 sm:px-2 ${
          orientation === 'vertical'
            ? durationMins < 35
              ? 'items-center py-0.5'
              : 'items-start pt-1.5 pb-1'
            : 'items-center py-1'
        }`}
      >
        {/* Completion toggle button */}
        <button
          type="button"
          data-complete-btn="true"
          onClick={(e) => {
            e.stopPropagation();
            onToggleComplete(task.id);
          }}
          aria-label={task.completed ? `لغو تکمیل ${task.title}` : `تکمیل ${task.title}`}
          aria-pressed={task.completed}
          className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
            task.completed
              ? 'border-white bg-white text-slate-900'
              : 'border-white/75 bg-black/15 hover:border-white'
          }`}
        >
          {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
        </button>

        {/* Title + inline duration + time */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspect(task.id);
          }}
          aria-label={`گزینه‌های ${task.title}`}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-right focus-visible:outline-none"
        >
          <span
            className={`min-w-0 flex-1 truncate text-xs font-semibold ${
              task.completed ? 'line-through decoration-white/70' : ''
            }`}
          >
            {task.title}
          </span>
          {durationMins >= 60 && (
            <span className="shrink-0 font-mono-tabular text-[10px] opacity-90" dir="ltr">
              {compactDuration}
            </span>
          )}
          {durationMins >= 150 && (
            <span className="hidden md:inline shrink-0 font-mono-tabular text-[10px] opacity-80" dir="ltr">
              ({timeRange})
            </span>
          )}
        </button>

        {/* Opt-in stats tracking indicator */}
        {task.trackInStats && durationMins >= 60 && (
          <span
            title="محاسبه در گزارش ساعات"
            className="shrink-0 opacity-85"
            aria-label="محاسبه در آمار"
          >
            <BarChart2 className="h-3 w-3" />
          </span>
        )}
      </div>

      {/* End resize handle */}
      <div
        role="separator"
        aria-label={`تغییر زمان پایان ${task.title}`}
        onPointerDown={(e) => {
          e.stopPropagation();
          onStartResizeEnd(e, task.id);
        }}
        className={
          orientation === 'horizontal'
            ? 'absolute right-0 top-0 bottom-0 w-2.5 cursor-ew-resize rounded-r-lg hover:bg-white/30'
            : 'absolute bottom-0 left-0 right-0 h-2.5 cursor-ns-resize rounded-b-lg hover:bg-white/30'
        }
      />
    </div>
  );
};
