import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight, Lock, Unlock, ZoomIn, ZoomOut} from 'lucide-react';
import type {
  CategoryItem,
  Orientation,
  TaskItem,
  TimeFormat,
  TimeGranularity,
} from '../types/timeline';
import {computeTimelineLanes} from '../utils/timelineLayout';
import {
  formatDurationCompact,
  formatHourAxisLabel,
  formatPersianDate,
  MINUTES_IN_DAY,
  snapMinutes,
  toDateKey,
  toPersianDigits,
} from '../utils/timeUtils';
import {TaskBar} from './TaskBar';

interface TimelineGridProps {
  dateKey: string;
  tasks: TaskItem[];
  categories: CategoryItem[];
  orientation: Orientation;
  granularity: TimeGranularity;
  timeFormat: TimeFormat;
  zoom: number;
  onChangeZoom: (nextZoom: number) => void;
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
  onPrevDay?: () => void;
  onNextDay?: () => void;
  compactHeader?: boolean;
  showBoundaryNav?: boolean;
  showZoomBar?: boolean;
}

type DragState =
  | {
      mode: 'create';
      anchorMin: number;
      currentMin: number;
      lane: number;
      maxDist: number;
      startClientX: number;
      startClientY: number;
    }
  | {
      mode: 'move';
      taskId: string;
      initialStartMin: number;
      initialEndMin: number;
      offsetMin: number;
      startClientX: number;
      startClientY: number;
      moved: boolean;
    }
  | {
      mode: 'resize-start' | 'resize-end';
      taskId: string;
      initialStartMin: number;
      initialEndMin: number;
      startClientX: number;
      startClientY: number;
      moved: boolean;
    };

export const TimelineGrid: React.FC<TimelineGridProps> = ({
  dateKey,
  tasks,
  categories,
  orientation,
  granularity,
  timeFormat,
  zoom,
  onChangeZoom,
  onCreateRange,
  onUpdateTaskPosition,
  onToggleComplete,
  onInspectTask,
  onPrevDay,
  onNextDay,
  compactHeader = false,
  showBoundaryNav = true,
  showZoomBar = true,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [touchLock, setTouchLock] = useState(false);

  // Refs for smooth 60fps edge auto-scrolling & touch hold detection
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = dragState;
  const pointerPosRef = useRef<{x: number; y: number} | null>(null);
  const touchHoldRef = useRef<{
    timer: number | null;
    startX: number;
    startY: number;
    active: boolean;
    pendingTaskId: string | null;
  }>({timer: null, startX: 0, startY: 0, active: false, pendingTaskId: null});

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const dayTasks = useMemo(() => tasks.filter((t) => t.date === dateKey), [tasks, dateKey]);
  const {positioned, laneCount} = useMemo(() => computeTimelineLanes(dayTasks), [dayTasks]);

  const baseTrackLengthPx = useMemo(() => {
    if (orientation === 'horizontal') {
      if (granularity === 5) return 2880;
      if (granularity === 15) return 1536;
      if (granularity === 30) return 1248;
      return 1008;
    }
    if (granularity === 5) return 2880;
    if (granularity === 15) return 1536;
    if (granularity === 30) return 1152;
    return 960;
  }, [orientation, granularity]);

  const safeZoom = Math.max(0.5, Math.min(2.5, zoom));
  const trackLengthPx = Math.round(baseTrackLengthPx * safeZoom);
  const effectiveLaneCount = laneCount + 1;
  const horizontalHeightPx = Math.max(132, effectiveLaneCount * 56 + 18);

  const clientPosToMinutes = useCallback(
    (clientX: number, clientY: number): number => {
      const el = trackRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      const ratio =
        orientation === 'horizontal'
          ? (clientX - rect.left) / rect.width
          : (clientY - rect.top) / rect.height;
      const clampedRatio = Math.max(0, Math.min(1, ratio));
      return snapMinutes(clampedRatio * MINUTES_IN_DAY, 5);
    },
    [orientation]
  );

  const clientPosToLane = useCallback(
    (clientX: number, clientY: number): number => {
      const el = trackRef.current;
      if (!el) return 0;
      const rect = el.getBoundingClientRect();
      if (orientation === 'horizontal') {
        const relY = Math.max(0, clientY - rect.top);
        return Math.max(0, Math.min(laneCount, Math.floor(relY / 56)));
      }
      const cols = Math.max(2, laneCount + 1);
      const relX = Math.max(0, Math.min(rect.width - 1, clientX - rect.left));
      return Math.max(0, Math.min(cols - 1, Math.floor((relX / rect.width) * cols)));
    },
    [orientation, laneCount]
  );

  const applyDragUpdate = useCallback(
    (state: DragState, clientX: number, clientY: number) => {
      const dist = Math.hypot(clientX - state.startClientX, clientY - state.startClientY);
      const currentMin = clientPosToMinutes(clientX, clientY);

      if (state.mode === 'create') {
        const nextLane = clientPosToLane(clientX, clientY);
        setDragState((prev) =>
          prev && prev.mode === 'create'
            ? {
                ...prev,
                currentMin,
                lane: nextLane,
                maxDist: Math.max(prev.maxDist, dist),
              }
            : prev
        );
        return;
      }

      if (dist < 4 && !state.moved) return;

      if (state.mode === 'move') {
        const duration = state.initialEndMin - state.initialStartMin;
        const candidateStart = snapMinutes(
          currentMin - state.offsetMin,
          5,
          0,
          MINUTES_IN_DAY - duration
        );
        const candidateEnd = candidateStart + duration;
        const targetLane = clientPosToLane(clientX, clientY);
        onUpdateTaskPosition(state.taskId, candidateStart, candidateEnd, targetLane, !state.moved);
        if (!state.moved) {
          setDragState((prev) => (prev && prev.mode === 'move' ? {...prev, moved: true} : prev));
        }
        return;
      }

      if (state.mode === 'resize-start') {
        const newStart = Math.min(
          state.initialEndMin - 5,
          snapMinutes(currentMin, 5, 0, MINUTES_IN_DAY - 5)
        );
        onUpdateTaskPosition(state.taskId, newStart, state.initialEndMin, undefined, !state.moved);
        if (!state.moved) {
          setDragState((prev) =>
            prev && prev.mode === 'resize-start' ? {...prev, moved: true} : prev
          );
        }
        return;
      }

      if (state.mode === 'resize-end') {
        const newEnd = Math.max(
          state.initialStartMin + 5,
          snapMinutes(currentMin, 5, 5, MINUTES_IN_DAY)
        );
        onUpdateTaskPosition(state.taskId, state.initialStartMin, newEnd, undefined, !state.moved);
        if (!state.moved) {
          setDragState((prev) =>
            prev && prev.mode === 'resize-end' ? {...prev, moved: true} : prev
          );
        }
      }
    },
    [clientPosToMinutes, clientPosToLane, onUpdateTaskPosition]
  );

  // Trackpad Pinch / Ctrl+Wheel Zoom anchored smoothly around cursor
  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = Math.max(0.5, Math.min(2.5, Number((safeZoom * factor).toFixed(2))));
      if (nextZoom === safeZoom) return;

      const rect = scroller.getBoundingClientRect();
      if (orientation === 'horizontal') {
        const pointerOffset = e.clientX - rect.left;
        const contentX = scroller.scrollLeft + pointerOffset;
        const ratio = nextZoom / safeZoom;
        onChangeZoom(nextZoom);
        requestAnimationFrame(() => {
          scroller.scrollLeft = Math.max(0, contentX * ratio - pointerOffset);
        });
      } else {
        const pointerOffset = e.clientY - rect.top;
        const contentY = scroller.scrollTop + pointerOffset;
        const ratio = nextZoom / safeZoom;
        onChangeZoom(nextZoom);
        requestAnimationFrame(() => {
          scroller.scrollTop = Math.max(0, contentY * ratio - pointerOffset);
        });
      }
    };
    scroller.addEventListener('wheel', handleWheel, {passive: false});
    return () => scroller.removeEventListener('wheel', handleWheel);
  }, [safeZoom, orientation, onChangeZoom]);

  // Smooth Edge Auto-Scroll during Drag (allows dragging all the way to 12:00 AM / end of track)
  useEffect(() => {
    if (!dragState) return;
    let rafId = 0;

    const tick = () => {
      const scroller = scrollRef.current;
      const pos = pointerPosRef.current;
      const activeDrag = dragRef.current;
      if (scroller && pos && activeDrag) {
        const rect = scroller.getBoundingClientRect();
        const edge = 52;
        const speed = 14;
        let scrolled = false;

        if (orientation === 'horizontal') {
          if (pos.x > rect.right - edge && scroller.scrollLeft < scroller.scrollWidth - scroller.clientWidth) {
            scroller.scrollLeft += speed;
            scrolled = true;
          } else if (pos.x < rect.left + edge && scroller.scrollLeft > 0) {
            scroller.scrollLeft -= speed;
            scrolled = true;
          }
        } else {
          if (pos.y > rect.bottom - edge && scroller.scrollTop < scroller.scrollHeight - scroller.clientHeight) {
            scroller.scrollTop += speed;
            scrolled = true;
          } else if (pos.y < rect.top + edge && scroller.scrollTop > 0) {
            scroller.scrollTop -= speed;
            scrolled = true;
          }
        }

        if (scrolled) {
          applyDragUpdate(activeDrag, pos.x, pos.y);
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [Boolean(dragState), orientation, applyDragUpdate]);

  // Native non-passive touch listeners so mobile long-press cleanly locks browser scroll
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const clearTimer = () => {
      if (touchHoldRef.current.timer !== null) {
        window.clearTimeout(touchHoldRef.current.timer);
        touchHoldRef.current.timer = null;
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      pointerPosRef.current = {x: touch.clientX, y: touch.clientY};
      const barEl = (e.target as HTMLElement)?.closest('[data-task-id]') as HTMLElement | null;
      const taskId = barEl?.dataset.taskId || null;

      if (touchLock) {
        touchHoldRef.current = {
          timer: null,
          startX: touch.clientX,
          startY: touch.clientY,
          active: true,
          pendingTaskId: taskId,
        };
        return;
      }

      clearTimer();
      touchHoldRef.current = {
        timer: window.setTimeout(() => {
          touchHoldRef.current.active = true;
          if (navigator.vibrate) {
            try {
              navigator.vibrate(20);
            } catch {
              // ignore
            }
          }
          if (!dragRef.current) {
            if (taskId) {
              const t = dayTasks.find((item) => item.id === taskId);
              if (t) {
                const pm = clientPosToMinutes(touch.clientX, touch.clientY);
                setDragState({
                  mode: 'move',
                  taskId: t.id,
                  initialStartMin: t.startMin,
                  initialEndMin: t.endMin,
                  offsetMin: pm - t.startMin,
                  startClientX: touch.clientX,
                  startClientY: touch.clientY,
                  moved: false,
                });
              }
            } else {
              const startMin = clientPosToMinutes(touch.clientX, touch.clientY);
              const startLane = clientPosToLane(touch.clientX, touch.clientY);
              setDragState({
                mode: 'create',
                anchorMin: startMin,
                currentMin: Math.min(MINUTES_IN_DAY, startMin + Math.max(15, granularity)),
                lane: startLane,
                maxDist: 0,
                startClientX: touch.clientX,
                startClientY: touch.clientY,
              });
            }
          }
        }, 210),
        startX: touch.clientX,
        startY: touch.clientY,
        active: false,
        pendingTaskId: taskId,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const touch = e.touches[0];
      pointerPosRef.current = {x: touch.clientX, y: touch.clientY};

      if (touchLock || touchHoldRef.current.active || dragRef.current) {
        e.preventDefault();
        if (dragRef.current) {
          applyDragUpdate(dragRef.current, touch.clientX, touch.clientY);
        }
        return;
      }

      const dist = Math.hypot(
        touch.clientX - touchHoldRef.current.startX,
        touch.clientY - touchHoldRef.current.startY
      );
      // 14px jitter tolerance during 210ms hold so Android finger wobble doesn't cancel hold
      if (dist > 14) {
        clearTimer();
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      clearTimer();
      const wasActive = touchHoldRef.current.active;
      touchHoldRef.current.active = false;
      if (wasActive && dragRef.current) {
        const t = e.changedTouches[0];
        if (dragRef.current.mode === 'create' && t) {
          const s = Math.min(dragRef.current.anchorMin, dragRef.current.currentMin);
          let end = Math.max(dragRef.current.anchorMin, dragRef.current.currentMin);
          const cancelledByReturn = dragRef.current.maxDist >= 10 && end - s < 5;
          const chosenLane = dragRef.current.lane;
          setDragState(null);
          if (cancelledByReturn) return;
          if (end - s < 5) end = Math.min(MINUTES_IN_DAY, s + 15);
          onCreateRange(dateKey, s, end, chosenLane > 0 ? chosenLane : undefined);
        } else {
          if (dragRef.current.mode !== 'create' && dragRef.current.moved) {
            suppressClickRef.current = true;
            setTimeout(() => {
              suppressClickRef.current = false;
            }, 80);
          }
          setDragState(null);
        }
      }
    };

    track.addEventListener('touchstart', onTouchStart, {passive: true});
    track.addEventListener('touchmove', onTouchMove, {passive: false});
    track.addEventListener('touchend', onTouchEnd, {passive: true});
    track.addEventListener('touchcancel', onTouchEnd, {passive: true});

    return () => {
      clearTimer();
      track.removeEventListener('touchstart', onTouchStart);
      track.removeEventListener('touchmove', onTouchMove);
      track.removeEventListener('touchend', onTouchEnd);
      track.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [touchLock, dayTasks, granularity, dateKey, clientPosToMinutes, clientPosToLane, applyDragUpdate, onCreateRange]);

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' && !touchLock) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if ((e.target as HTMLElement).closest('[data-testid^="task-bar-"]')) return;
    const el = trackRef.current;
    if (!el) return;
    pointerPosRef.current = {x: e.clientX, y: e.clientY};
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const startMin = clientPosToMinutes(e.clientX, e.clientY);
    const startLane = clientPosToLane(e.clientX, e.clientY);
    setDragState({
      mode: 'create',
      anchorMin: startMin,
      currentMin: Math.min(MINUTES_IN_DAY, startMin + Math.max(15, granularity)),
      lane: startLane,
      maxDist: 0,
      startClientX: e.clientX,
      startClientY: e.clientY,
    });
  };

  const handleStartMove = (e: React.PointerEvent, taskId: string) => {
    if (e.pointerType === 'touch' && !touchLock) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const task = dayTasks.find((t) => t.id === taskId);
    if (!task) return;
    const el = trackRef.current;
    if (!el) return;
    pointerPosRef.current = {x: e.clientX, y: e.clientY};
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const pointerMin = clientPosToMinutes(e.clientX, e.clientY);
    setDragState({
      mode: 'move',
      taskId,
      initialStartMin: task.startMin,
      initialEndMin: task.endMin,
      offsetMin: pointerMin - task.startMin,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
    });
  };

  const handleStartResize = (
    mode: 'resize-start' | 'resize-end',
    e: React.PointerEvent,
    taskId: string
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const task = dayTasks.find((t) => t.id === taskId);
    if (!task) return;
    const el = trackRef.current;
    if (!el) return;
    pointerPosRef.current = {x: e.clientX, y: e.clientY};
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setDragState({
      mode,
      taskId,
      initialStartMin: task.startMin,
      initialEndMin: task.endMin,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerPosRef.current = {x: e.clientX, y: e.clientY};
    if (!dragState) return;
    applyDragUpdate(dragState, e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const el = trackRef.current;
    if (el && el.hasPointerCapture && el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }

    if (dragState.mode === 'create') {
      const dist = Math.hypot(e.clientX - dragState.startClientX, e.clientY - dragState.startClientY);
      const maxDist = Math.max(dragState.maxDist, dist);
      let s = Math.min(dragState.anchorMin, dragState.currentMin);
      let end = Math.max(dragState.anchorMin, dragState.currentMin);
      const cancelledByReturn = maxDist >= 10 && end - s < 5;
      const chosenLane = dragState.lane;
      setDragState(null);
      if (cancelledByReturn) return;
      if (maxDist < 6) {
        s = dragState.anchorMin;
        end = Math.min(MINUTES_IN_DAY, s + Math.max(30, granularity));
      } else if (end - s < 5) {
        end = Math.min(MINUTES_IN_DAY, s + 15);
      }
      onCreateRange(dateKey, s, end, chosenLane > 0 ? chosenLane : undefined);
      return;
    }

    if (dragState.moved) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 80);
    }
    setDragState(null);
  };

  const handleSafeInspect = (taskId: string) => {
    if (suppressClickRef.current) return;
    onInspectTask(taskId);
  };

  const ticks = useMemo(() => {
    const arr: Array<{min: number; isHour: boolean; isQuarter: boolean}> = [];
    for (let m = 0; m <= MINUTES_IN_DAY; m += granularity) {
      arr.push({
        min: m,
        isHour: m % 60 === 0,
        isQuarter: m % 15 === 0,
      });
    }
    return arr;
  }, [granularity]);

  const todayKey = toDateKey(new Date());
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const isToday = dateKey === todayKey;
  const nowPct = (nowMinutes / MINUTES_IN_DAY) * 100;

  const ghostRange =
    dragState?.mode === 'create'
      ? (() => {
          const s = Math.min(dragState.anchorMin, dragState.currentMin);
          const e = Math.max(dragState.anchorMin, dragState.currentMin);
          const cancelled = dragState.maxDist >= 10 && e - s < 5;
          return {
            startMin: s,
            endMin: Math.max(s + 5, e),
            lane: dragState.lane,
            cancelled,
          };
        })()
      : null;

  const persianDate = formatPersianDate(dateKey);

  return (
    <div
      data-testid={`timeline-day-${dateKey}`}
      className="flex flex-col rounded-xl border border-slate-200 bg-white dark:border-[#2D2E30] dark:bg-[#1B1C1D]"
    >
      {compactHeader && (
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-[#2D2E30]">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-semibold text-slate-900 dark:text-[#E3E3E3]">
              {persianDate.full}
            </span>
            {isToday && (
              <span className="text-xs font-medium text-blue-600 dark:text-[#8AB4F8]">· امروز</span>
            )}
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {toPersianDigits(dayTasks.length)} تسک
          </span>
        </div>
      )}

      {/* Timeline Top Bar: Zoom Controls + Mobile Drag-Lock Toggle */}
      {showZoomBar && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-3 py-1.5 dark:border-[#262729] dark:bg-[#171819]">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">بزرگنمایی:</span>
            <button
              type="button"
              onClick={() => onChangeZoom(Math.max(0.5, Number((safeZoom - 0.25).toFixed(2))))}
              aria-label="کوچک‌نمایی خط زمان"
              className="rounded-md border border-slate-200 bg-white p-1 text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:bg-[#242527] dark:text-slate-200 dark:hover:bg-[#303134]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChangeZoom(1)}
              aria-label="بازنشانی بزرگنمایی"
              className="min-w-[46px] rounded-md border border-slate-200 bg-white px-2 py-0.5 text-center font-mono-tabular text-[11px] font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:bg-[#242527] dark:text-slate-200"
            >
              {Math.round(safeZoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => onChangeZoom(Math.min(2.5, Number((safeZoom + 0.25).toFixed(2))))}
              aria-label="بزرگ‌نمایی خط زمان"
              className="rounded-md border border-slate-200 bg-white p-1 text-slate-700 hover:bg-slate-100 dark:border-[#3C4043] dark:bg-[#242527] dark:text-slate-200 dark:hover:bg-[#303134]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <span className="hidden sm:inline text-[10px] text-slate-400">
              (یا Ctrl + اسکرول / پینچ ترک‌پد)
            </span>
          </div>

          <button
            type="button"
            onClick={() => setTouchLock((v) => !v)}
            aria-pressed={touchLock}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
              touchLock
                ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-[#3C4043] dark:bg-[#242527] dark:text-slate-300'
            }`}
          >
            {touchLock ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
            <span>{touchLock ? 'حالت کشیدن لمسی: قفل (بدون اسکرول)' : 'کشیدن لمسی: نگه‌داشتن یا قفل'}</span>
          </button>
        </div>
      )}

      {/* Scrollable Timeline Canvas */}
      <div
        ref={scrollRef}
        className={`relative overflow-auto ${orientation === 'vertical' ? 'max-h-[580px]' : ''}`}
        dir="ltr"
      >
        {orientation === 'horizontal' ? (
          <div className="flex items-stretch" style={{minWidth: `${trackLengthPx + (showBoundaryNav ? 128 : 0)}px`}}>
            {showBoundaryNav && onPrevDay && (
              <button
                type="button"
                onClick={onPrevDay}
                aria-label="روز قبل"
                className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 border-r border-slate-200 bg-slate-50/70 px-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-[#2D2E30] dark:bg-[#161718] dark:text-slate-400 dark:hover:bg-[#242527] dark:hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>روز قبل</span>
              </button>
            )}

            <div className="flex flex-col" style={{width: `${trackLengthPx}px`}}>
              {/* Time Ruler */}
              <div className="relative h-9 border-b border-slate-200 bg-slate-50/60 dark:border-[#2D2E30] dark:bg-[#171819]">
                {ticks
                  .filter((t) => t.isHour)
                  .map((t) => {
                    const leftPct = (t.min / MINUTES_IN_DAY) * 100;
                    const isStart = t.min === 0;
                    const isEnd = t.min === MINUTES_IN_DAY;
                    return (
                      <div
                        key={t.min}
                        style={{left: `${leftPct}%`}}
                        className={`absolute top-0 bottom-0 flex items-center ${
                          isStart ? 'translate-x-1' : isEnd ? '-translate-x-full pr-1' : '-translate-x-1/2'
                        }`}
                      >
                        <span className="whitespace-nowrap font-mono-tabular text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {formatHourAxisLabel(t.min, timeFormat)}
                        </span>
                      </div>
                    );
                  })}
              </div>

              {/* Interactive Track */}
              <div
                ref={trackRef}
                data-testid="timeline-track"
                onPointerDown={handleTrackPointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                style={{height: `${horizontalHeightPx}px`}}
                className={`relative cursor-crosshair select-none bg-white dark:bg-[#131314] ${
                  dragState || touchLock ? 'touch-none' : 'touch-pan-x touch-pan-y'
                }`}
              >
                {ticks.map((t) => {
                  if (t.min === 0 || t.min === MINUTES_IN_DAY) return null;
                  const leftPct = (t.min / MINUTES_IN_DAY) * 100;
                  return (
                    <div
                      key={t.min}
                      style={{left: `${leftPct}%`}}
                      className={`pointer-events-none absolute top-0 bottom-0 border-l ${
                        t.isHour
                          ? 'border-slate-200 dark:border-[#2D2E30]'
                          : t.isQuarter
                            ? 'border-slate-100 dark:border-[#222325]'
                            : 'border-slate-100/60 dark:border-[#1B1C1E]'
                      }`}
                    />
                  );
                })}

                {Array.from({length: effectiveLaneCount}, (_, idx) => (
                  <div
                    key={idx}
                    style={{top: `${idx * 56}px`, height: '56px'}}
                    className="pointer-events-none absolute left-0 right-0 border-b border-dashed border-slate-100 dark:border-[#202124]"
                  />
                ))}

                {isToday && (
                  <div
                    style={{left: `${nowPct}%`}}
                    className="pointer-events-none absolute top-0 bottom-0 z-20 w-[1.5px] bg-blue-500 dark:bg-white"
                  >
                    <div className="absolute -left-[4px] -top-[4px] h-2.5 w-2.5 rounded-full bg-blue-500 dark:bg-white" />
                  </div>
                )}

                {/* Drag-to-create ghost preview: English duration ONLY (renders directly inside chosen lane) */}
                {ghostRange && (
                  <div
                    data-testid="create-ghost-bar"
                    style={{
                      left: `${(ghostRange.startMin / MINUTES_IN_DAY) * 100}%`,
                      width: `${((ghostRange.endMin - ghostRange.startMin) / MINUTES_IN_DAY) * 100}%`,
                      top: `${ghostRange.lane * 56 + 6}px`,
                      height: '44px',
                    }}
                    className={`pointer-events-none absolute z-30 flex items-center justify-center rounded-lg border-2 border-dashed px-2 font-mono-tabular text-xs font-bold ${
                      ghostRange.cancelled
                        ? 'border-rose-400/70 bg-rose-500/15 text-rose-500 opacity-65'
                        : 'border-blue-500 bg-blue-500/20 text-blue-700 dark:border-[#8AB4F8] dark:bg-[#8AB4F8]/25 dark:text-[#D2E3FC]'
                    }`}
                  >
                    <span dir="ltr">
                      {ghostRange.cancelled
                        ? '×'
                        : formatDurationCompact(ghostRange.endMin - ghostRange.startMin)}
                    </span>
                  </div>
                )}

                {positioned.map((pos) => (
                  <TaskBar
                    key={pos.task.id}
                    positioned={pos}
                    orientation="horizontal"
                    timeFormat={timeFormat}
                    category={categoryMap.get(pos.task.categoryId)}
                    isDragging={dragState?.mode !== 'create' && dragState?.taskId === pos.task.id}
                    onToggleComplete={onToggleComplete}
                    onInspect={handleSafeInspect}
                    onStartMove={handleStartMove}
                    onStartResizeStart={(ev, id) => handleStartResize('resize-start', ev, id)}
                    onStartResizeEnd={(ev, id) => handleStartResize('resize-end', ev, id)}
                  />
                ))}
              </div>
            </div>

            {showBoundaryNav && onNextDay && (
              <button
                type="button"
                onClick={onNextDay}
                aria-label="روز بعد"
                className="flex w-16 shrink-0 flex-col items-center justify-center gap-1 border-l border-slate-200 bg-slate-50/70 px-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-[#2D2E30] dark:bg-[#161718] dark:text-slate-400 dark:hover:bg-[#242527] dark:hover:text-white"
              >
                <ChevronRight className="h-4 w-4" />
                <span>روز بعد</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col">
            {showBoundaryNav && onPrevDay && (
              <button
                type="button"
                onClick={onPrevDay}
                aria-label="روز قبل"
                className="flex h-10 w-full items-center justify-center gap-1.5 border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-[#2D2E30] dark:bg-[#161718] dark:text-slate-400 dark:hover:bg-[#242527] dark:hover:text-white"
              >
                <ChevronLeft className="h-4 w-4 rotate-90" />
                <span>روز قبل ({formatHourAxisLabel(0, timeFormat)})</span>
              </button>
            )}

            <div className="flex" style={{height: `${trackLengthPx}px`}}>
              <div className="relative w-16 shrink-0 border-r border-slate-200 bg-slate-50/60 dark:border-[#2D2E30] dark:bg-[#171819]">
                {ticks
                  .filter((t) => t.isHour)
                  .map((t) => {
                    const topPct = (t.min / MINUTES_IN_DAY) * 100;
                    const isStart = t.min === 0;
                    const isEnd = t.min === MINUTES_IN_DAY;
                    return (
                      <div
                        key={t.min}
                        style={{top: `${topPct}%`}}
                        className={`absolute left-0 right-0 flex justify-center ${
                          isStart ? 'translate-y-0.5' : isEnd ? '-translate-y-full pb-0.5' : '-translate-y-1/2'
                        }`}
                      >
                        <span className="whitespace-nowrap font-mono-tabular text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {formatHourAxisLabel(t.min, timeFormat)}
                        </span>
                      </div>
                    );
                  })}
              </div>

              <div
                ref={trackRef}
                data-testid="timeline-track"
                onPointerDown={handleTrackPointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                className={`relative flex-1 cursor-crosshair select-none bg-white dark:bg-[#131314] ${
                  dragState || touchLock ? 'touch-none' : 'touch-pan-x touch-pan-y'
                }`}
              >
                {ticks.map((t) => {
                  if (t.min === 0 || t.min === MINUTES_IN_DAY) return null;
                  const topPct = (t.min / MINUTES_IN_DAY) * 100;
                  return (
                    <div
                      key={t.min}
                      style={{top: `${topPct}%`}}
                      className={`pointer-events-none absolute left-0 right-0 border-t ${
                        t.isHour
                          ? 'border-slate-200 dark:border-[#2D2E30]'
                          : t.isQuarter
                            ? 'border-slate-100 dark:border-[#222325]'
                            : 'border-slate-100/60 dark:border-[#1B1C1E]'
                      }`}
                    />
                  );
                })}

                {/* Vertical lane dividers so user can clearly draw/drop into any lane */}
                {Array.from({length: Math.max(2, effectiveLaneCount)}, (_, idx) => (
                  <div
                    key={`vlane-${idx}`}
                    style={{
                      left: `${(idx / Math.max(2, effectiveLaneCount)) * 100}%`,
                      width: `${100 / Math.max(2, effectiveLaneCount)}%`,
                    }}
                    className="pointer-events-none absolute top-0 bottom-0 border-r border-dashed border-slate-100 dark:border-[#202124]"
                  />
                ))}

                {isToday && (
                  <div
                    style={{top: `${nowPct}%`}}
                    className="pointer-events-none absolute left-0 right-0 z-20 h-[1.5px] bg-blue-500 dark:bg-white"
                  >
                    <div className="absolute -left-[4px] -top-[4px] h-2.5 w-2.5 rounded-full bg-blue-500 dark:bg-white" />
                  </div>
                )}

                {ghostRange && (
                  <div
                    data-testid="create-ghost-bar"
                    style={{
                      top: `${(ghostRange.startMin / MINUTES_IN_DAY) * 100}%`,
                      height: `${((ghostRange.endMin - ghostRange.startMin) / MINUTES_IN_DAY) * 100}%`,
                      left: `${(Math.min(Math.max(2, effectiveLaneCount) - 1, ghostRange.lane) / Math.max(2, effectiveLaneCount)) * 100}%`,
                      width: `calc(${100 / Math.max(2, effectiveLaneCount)}% - 4px)`,
                      marginLeft: '2px',
                    }}
                    className={`pointer-events-none absolute z-30 flex items-center justify-center rounded-lg border-2 border-dashed px-3 font-mono-tabular text-xs font-bold ${
                      ghostRange.cancelled
                        ? 'border-rose-400/70 bg-rose-500/15 text-rose-500 opacity-65'
                        : 'border-blue-500 bg-blue-500/20 text-blue-700 dark:border-[#8AB4F8] dark:bg-[#8AB4F8]/25 dark:text-[#D2E3FC]'
                    }`}
                  >
                    <span dir="ltr">
                      {ghostRange.cancelled
                        ? '×'
                        : formatDurationCompact(ghostRange.endMin - ghostRange.startMin)}
                    </span>
                  </div>
                )}

                {positioned.map((pos) => (
                  <TaskBar
                    key={pos.task.id}
                    positioned={pos}
                    orientation="vertical"
                    timeFormat={timeFormat}
                    category={categoryMap.get(pos.task.categoryId)}
                    isDragging={dragState?.mode !== 'create' && dragState?.taskId === pos.task.id}
                    onToggleComplete={onToggleComplete}
                    onInspect={handleSafeInspect}
                    onStartMove={handleStartMove}
                    onStartResizeStart={(ev, id) => handleStartResize('resize-start', ev, id)}
                    onStartResizeEnd={(ev, id) => handleStartResize('resize-end', ev, id)}
                  />
                ))}
              </div>
            </div>

            {showBoundaryNav && onNextDay && (
              <button
                type="button"
                onClick={onNextDay}
                aria-label="روز بعد"
                className="flex h-10 w-full items-center justify-center gap-1.5 border-t border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-[#2D2E30] dark:bg-[#161718] dark:text-slate-400 dark:hover:bg-[#242527] dark:hover:text-white"
              >
                <ChevronRight className="h-4 w-4 rotate-90" />
                <span>روز بعد ({formatHourAxisLabel(0, timeFormat)})</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
