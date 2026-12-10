import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Bell, Check, Plus, X} from 'lucide-react';
import type {
  AppSettings,
  CalendarViewMode,
  CategoryItem,
  RepeatMode,
  TaskItem,
  TimeGranularity,
} from './types/timeline';
import {TASK_COLORS} from './utils/colors';
import {playNotificationChime, showBrowserNotification} from './utils/notifications';
import {generateRepeatedTasks} from './utils/repeatUtils';
import {
  ensureSyncKey,
  loadCategories,
  loadSettings,
  loadTasks,
  saveCategories,
  saveSettings,
  saveTasks,
} from './utils/storage';
import {
  addDays,
  formatDurationFa,
  formatMinutesToTime,
  toDateKey,
  toPersianDigits,
} from './utils/timeUtils';
import {HeaderToolbar} from './components/HeaderToolbar';
import {TimelineGrid} from './components/TimelineGrid';
import {StackedDaysView} from './components/StackedDaysView';
import {WeekView} from './components/WeekView';
import {MonthView} from './components/MonthView';
import {StatsSidebar} from './components/StatsSidebar';
import {TaskModal} from './components/TaskModal';
import {CategoryModal} from './components/CategoryModal';
import {TaskActionPopover} from './components/TaskActionPopover';
import {SettingsModal} from './components/SettingsModal';

export default function App() {
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadTasks());
  const [categories, setCategories] = useState<CategoryItem[]>(() => loadCategories());
  const [settings, setSettings] = useState<AppSettings>(() => ensureSyncKey(loadSettings()));
  const [anchorDateKey, setAnchorDateKey] = useState<string>(() => toDateKey(new Date()));

  // Undo / Redo History Stacks (up to 60 snapshots)
  const [undoStack, setUndoStack] = useState<TaskItem[][]>([]);
  const [redoStack, setRedoStack] = useState<TaskItem[][]>([]);
  const tasksRef = useRef<TaskItem[]>(tasks);
  tasksRef.current = tasks;

  // Quick Action Popover State (opens when clicking a task bar)
  const [inspectedTaskId, setInspectedTaskId] = useState<string | null>(null);

  // Task Modal State
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [draftDate, setDraftDate] = useState<string>(() => toDateKey(new Date()));
  const [draftStartMin, setDraftStartMin] = useState<number>(540);
  const [draftEndMin, setDraftEndMin] = useState<number>(600);
  const [draftManualLane, setDraftManualLane] = useState<number | undefined>(undefined);

  // Category Modal State
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);

  // Settings Modal State
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  // Active Reminder Toast Banner
  const [activeAlert, setActiveAlert] = useState<{id: string; title: string; timeText: string} | null>(
    null
  );
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    saveCategories(categories);
  }, [categories]);

  useEffect(() => {
    saveSettings(settings);
    document.documentElement.classList.toggle('dark', settings.theme === 'dark');
  }, [settings]);

  // Task Reminder Scheduler (checks every 15s for today's uncompleted tasks)
  useEffect(() => {
    if (!settings.notificationsEnabled) return;

    const checkReminders = () => {
      const now = new Date();
      const todayKey = toDateKey(now);
      const nowMin = now.getHours() * 60 + now.getMinutes();

      for (const task of tasks) {
        if (task.completed || task.date !== todayKey) continue;
        const lead = task.reminderMinutes;
        if (lead == null) continue;
        const triggerMin = Math.max(0, task.startMin - lead);
        const fireKey = `${task.id}-${task.date}-${triggerMin}`;
        if (nowMin >= triggerMin && nowMin <= triggerMin + 1 && !notifiedKeysRef.current.has(fireKey)) {
          notifiedKeysRef.current.add(fireKey);
          const timeText = formatMinutesToTime(task.startMin, settings.timeFormat);
          playNotificationChime();
          showBrowserNotification(`یادآور زمان‌نگار: ${task.title}`, `شروع در ساعت ${timeText}`);
          setActiveAlert({id: task.id, title: task.title, timeText});
          break;
        }
      }
    };

    checkReminders();
    const timer = window.setInterval(checkReminders, 15000);
    return () => window.clearInterval(timer);
  }, [tasks, settings.notificationsEnabled, settings.timeFormat]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const dayTasksSorted = useMemo(
    () => tasks.filter((t) => t.date === anchorDateKey).sort((a, b) => a.startMin - b.startMin),
    [tasks, anchorDateKey]
  );

  const inspectedTask = useMemo(
    () => (inspectedTaskId ? tasks.find((t) => t.id === inspectedTaskId) ?? null : null),
    [inspectedTaskId, tasks]
  );

  const applyTaskChange = useCallback(
    (updater: (prev: TaskItem[]) => TaskItem[], recordHistory = true) => {
      const snapshot = tasksRef.current;
      if (recordHistory) {
        setUndoStack((u) => [...u.slice(-59), snapshot]);
        setRedoStack([]);
      }
      setTasks(updater);
    },
    []
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prevUndo) => {
      if (prevUndo.length === 0) return prevUndo;
      const previous = prevUndo[prevUndo.length - 1];
      setRedoStack((r) => [...r.slice(-59), tasksRef.current]);
      setTasks(previous);
      return prevUndo.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setRedoStack((prevRedo) => {
      if (prevRedo.length === 0) return prevRedo;
      const next = prevRedo[prevRedo.length - 1];
      setUndoStack((u) => [...u.slice(-59), tasksRef.current]);
      setTasks(next);
      return prevRedo.slice(0, -1);
    });
  }, []);

  // Global Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z shortcuts (works regardless of Persian/English keyboard layout)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'KeyZ' || e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (e.code === 'KeyY' || e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo]);

  const openCreateModal = useCallback(
    (dateKey: string, startMin = 540, endMin = 600, initialLane?: number) => {
      setEditingTask(null);
      setDraftDate(dateKey);
      setDraftStartMin(startMin);
      setDraftEndMin(endMin);
      setDraftManualLane(initialLane);
      setTaskModalOpen(true);
    },
    []
  );

  const openEditModal = useCallback(
    (taskId: string) => {
      const found = tasks.find((t) => t.id === taskId);
      if (!found) return;
      setEditingTask(found);
      setTaskModalOpen(true);
    },
    [tasks]
  );

  const handleSaveTask = (data: Omit<TaskItem, 'id'>, existingId?: string) => {
    if (existingId) {
      applyTaskChange((prev) => prev.map((t) => (t.id === existingId ? {...data, id: existingId} : t)));
    } else {
      const id = `task-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      applyTaskChange((prev) => [...prev, {...data, id}]);
    }
  };

  const handleDeleteTask = (taskId: string) => {
    applyTaskChange((prev) => prev.filter((t) => t.id !== taskId));
  };

  const handleToggleComplete = useCallback(
    (taskId: string) => {
      applyTaskChange((prev) => prev.map((t) => (t.id === taskId ? {...t, completed: !t.completed} : t)));
    },
    [applyTaskChange]
  );

  const handleUpdateTaskPosition = useCallback(
    (
      taskId: string,
      newStartMin: number,
      newEndMin: number,
      newManualLane?: number,
      recordHistory = true
    ) => {
      applyTaskChange(
        (prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  startMin: newStartMin,
                  endMin: newEndMin,
                  ...(newManualLane !== undefined ? {manualLane: newManualLane} : {}),
                }
              : t
          ),
        recordHistory
      );
    },
    [applyTaskChange]
  );

  const handleCopyTomorrow = (task: TaskItem) => {
    const copies = generateRepeatedTasks(task, 'tomorrow', 1);
    applyTaskChange((prev) => [...prev, ...copies]);
  };

  const handleRepeatTask = (task: TaskItem, mode: RepeatMode, count: number) => {
    const copies = generateRepeatedTasks(task, mode, count);
    applyTaskChange((prev) => [...prev, ...copies]);
  };

  const handleSaveCategory = (data: Omit<CategoryItem, 'id'>, existingId?: string) => {
    if (existingId) {
      setCategories((prev) => prev.map((c) => (c.id === existingId ? {...data, id: existingId} : c)));
    } else {
      const id = `cat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setCategories((prev) => [...prev, {...data, id}]);
    }
  };

  const handleDeleteCategory = (catId: string) => {
    if (categories.length <= 1) return;
    const fallbackId = categories.find((c) => c.id !== catId)?.id ?? categories[0].id;
    setCategories((prev) => prev.filter((c) => c.id !== catId));
    setTasks((prev) => prev.map((t) => (t.categoryId === catId ? {...t, categoryId: fallbackId} : t)));
  };

  const handleStepDate = (delta: -1 | 1) => {
    const stepDays =
      settings.viewMode === 'week'
        ? delta * 7
        : settings.viewMode === 'month'
          ? delta * 30
          : settings.viewMode === 'stacked'
            ? delta * settings.stackedDaysCount
            : delta;
    setAnchorDateKey((prev) => addDays(prev, stepDays));
  };

  const handleImportBackup = (data: {
    tasks: TaskItem[];
    categories: CategoryItem[];
    settings?: Partial<AppSettings>;
  }) => {
    applyTaskChange(() => data.tasks);
    if (data.categories.length > 0) {
      setCategories(data.categories);
    }
    if (data.settings) {
      setSettings((prev) => ({...prev, ...data.settings}));
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-[#131314] dark:text-[#E3E3E3]">
      <HeaderToolbar
        anchorDateKey={anchorDateKey}
        settings={settings}
        onChangeViewMode={(viewMode: CalendarViewMode) => setSettings((s) => ({...s, viewMode}))}
        onToggleOrientation={() =>
          setSettings((s) => ({
            ...s,
            orientation: s.orientation === 'horizontal' ? 'vertical' : 'horizontal',
          }))
        }
        onChangeGranularity={(granularity: TimeGranularity) =>
          setSettings((s) => ({...s, granularity}))
        }
        onOpenSettings={() => setSettingsModalOpen(true)}
        onToggleSidebar={() =>
          setSettings((s) => ({...s, showStatsSidebar: !s.showStatsSidebar}))
        }
        onStepDate={handleStepDate}
        onGoToday={() => setAnchorDateKey(toDateKey(new Date()))}
        onNewTask={() => openCreateModal(anchorDateKey, 540, 600)}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
      />

      {/* In-App Notification Reminder Banner */}
      {activeAlert && (
        <div
          role="status"
          className="mx-auto mt-3 flex w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6"
        >
          <div className="flex w-full items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-500/15 px-4 py-2.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 shrink-0 text-amber-500" />
              <span>
                یادآور تسک «{activeAlert.title}» — زمان شروع:{' '}
                <span className="font-mono-tabular" dir="ltr">
                  {activeAlert.timeText}
                </span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveAlert(null)}
              aria-label="بستن اعلان"
              className="rounded p-1 hover:bg-black/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 p-4 sm:p-6 lg:flex-row">
        {/* Primary Calendar / Timeline Workspace */}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          {settings.viewMode === 'day' && (
            <>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>
                  برای ساخت تسک روی خط زمان بکشید · برای جابه‌جایی زمان یا تغییر لایه، نوار را بکشید · کلیک روی تسک برای گزینه‌ها
                </span>
                <span className="tabular-nums">
                  {toPersianDigits(dayTasksSorted.length)} تسک در این روز
                </span>
              </div>

              <TimelineGrid
                dateKey={anchorDateKey}
                tasks={tasks}
                categories={categories}
                orientation={settings.orientation}
                granularity={settings.granularity}
                timeFormat={settings.timeFormat}
                zoom={settings.zoom}
                onChangeZoom={(zoom) => setSettings((s) => ({...s, zoom}))}
                onCreateRange={openCreateModal}
                onUpdateTaskPosition={handleUpdateTaskPosition}
                onToggleComplete={handleToggleComplete}
                onInspectTask={(id) => setInspectedTaskId(id)}
                onPrevDay={() => setAnchorDateKey((d) => addDays(d, -1))}
                onNextDay={() => setAnchorDateKey((d) => addDays(d, 1))}
              />

              {/* Clean Day Task List */}
              <section
                aria-label="فهرست تسک‌های امروز"
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-[#2D2E30] dark:bg-[#1B1C1D]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    فهرست تسک‌های این روز
                  </h2>
                  <button
                    type="button"
                    onClick={() => openCreateModal(anchorDateKey, 600, 660)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline dark:text-[#8AB4F8]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>افزودن تسک</span>
                  </button>
                </div>

                {dayTasksSorted.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      هنوز تسکی برای این روز ثبت نشده است. روی خط زمان بکشید یا اولین تسک را بسازید.
                    </p>
                    <button
                      type="button"
                      onClick={() => openCreateModal(anchorDateKey, 540, 600)}
                      className="mt-1 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-[#8AB4F8] dark:text-slate-950"
                    >
                      ساخت اولین تسک
                    </button>
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-[#262729]">
                    {dayTasksSorted.map((task) => {
                      const cat = categoryMap.get(task.categoryId);
                      const palette = TASK_COLORS[task.colorOverride ?? cat?.color ?? 'blue'];
                      return (
                        <li key={task.id} className="flex items-center justify-between gap-3 py-2.5">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => handleToggleComplete(task.id)}
                              aria-label={task.completed ? `لغو تکمیل ${task.title}` : `تکمیل ${task.title}`}
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                task.completed
                                  ? `${palette.dotClass} border-transparent text-white`
                                  : 'border-slate-400 hover:border-slate-600 dark:border-slate-500'
                              }`}
                            >
                              {task.completed && <Check className="h-3 w-3 stroke-[3]" />}
                            </button>

                            <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${palette.dotClass}`} />

                            <button
                              type="button"
                              onClick={() => setInspectedTaskId(task.id)}
                              className="min-w-0 truncate text-right text-sm font-medium text-slate-900 hover:text-blue-600 dark:text-slate-100 dark:hover:text-[#8AB4F8]"
                            >
                              <span className={task.completed ? 'line-through opacity-60' : ''}>
                                {task.title}
                              </span>
                            </button>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span>{cat?.name ?? 'سایر'}</span>
                            {task.trackInStats && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-600 dark:text-emerald-400">در گزارش</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-slate-700 dark:text-slate-200">
                              {formatDurationFa(task.endMin - task.startMin)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular" dir="ltr">
                              {formatMinutesToTime(task.startMin, settings.timeFormat)} –{' '}
                              {formatMinutesToTime(task.endMin, settings.timeFormat, true)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            </>
          )}

          {settings.viewMode === 'stacked' && (
            <StackedDaysView
              anchorDateKey={anchorDateKey}
              daysCount={settings.stackedDaysCount}
              tasks={tasks}
              categories={categories}
              orientation={settings.orientation}
              granularity={settings.granularity}
              timeFormat={settings.timeFormat}
              zoom={settings.zoom}
              onChangeZoom={(zoom) => setSettings((s) => ({...s, zoom}))}
              onChangeDaysCount={(stackedDaysCount) =>
                setSettings((s) => ({...s, stackedDaysCount}))
              }
              onCreateRange={openCreateModal}
              onUpdateTaskPosition={handleUpdateTaskPosition}
              onToggleComplete={handleToggleComplete}
              onInspectTask={(id) => setInspectedTaskId(id)}
            />
          )}

          {settings.viewMode === 'week' && (
            <WeekView
              anchorDateKey={anchorDateKey}
              tasks={tasks}
              categories={categories}
              orientation={settings.orientation}
              granularity={settings.granularity}
              timeFormat={settings.timeFormat}
              onSelectDay={(dayKey) => {
                setAnchorDateKey(dayKey);
                setSettings((s) => ({...s, viewMode: 'day'}));
              }}
              onCreateRange={openCreateModal}
              onToggleComplete={handleToggleComplete}
              onEditTask={(id) => setInspectedTaskId(id)}
            />
          )}

          {settings.viewMode === 'month' && (
            <MonthView
              anchorDateKey={anchorDateKey}
              tasks={tasks}
              categories={categories}
              onSelectDay={(dayKey) => {
                setAnchorDateKey(dayKey);
                setSettings((s) => ({...s, viewMode: 'day'}));
              }}
              onQuickCreateForDay={(dayKey) => openCreateModal(dayKey, 540, 600)}
              onEditTask={(id) => setInspectedTaskId(id)}
            />
          )}
        </div>

        {/* Opt-in Stats & Category Memory Sidebar */}
        {settings.showStatsSidebar && (
          <StatsSidebar
            tasks={tasks}
            categories={categories}
            anchorDateKey={anchorDateKey}
            onAddCategory={() => {
              setEditingCategory(null);
              setCatModalOpen(true);
            }}
            onEditCategory={(cat) => {
              setEditingCategory(cat);
              setCatModalOpen(true);
            }}
          />
        )}
      </main>

      {/* Mobile Floating + FAB */}
      <button
        type="button"
        onClick={() => openCreateModal(anchorDateKey, 540, 600)}
        aria-label="افزودن سریع تسک"
        className="fixed bottom-5 left-5 z-30 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg transition-transform hover:scale-105 hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 lg:hidden dark:bg-[#1A73E8] dark:hover:bg-[#1E7EFA]"
      >
        <Plus className="h-6 w-6" />
      </button>

      <TaskActionPopover
        task={inspectedTask}
        category={inspectedTask ? categoryMap.get(inspectedTask.categoryId) : undefined}
        timeFormat={settings.timeFormat}
        onClose={() => setInspectedTaskId(null)}
        onToggleComplete={handleToggleComplete}
        onEdit={openEditModal}
        onDelete={handleDeleteTask}
        onCopyTomorrow={handleCopyTomorrow}
        onRepeatTask={handleRepeatTask}
      />

      <TaskModal
        isOpen={taskModalOpen}
        editingTask={editingTask}
        initialDate={draftDate}
        initialStartMin={draftStartMin}
        initialEndMin={draftEndMin}
        initialManualLane={draftManualLane}
        categories={categories}
        timeFormat={settings.timeFormat}
        defaultReminderMinutes={settings.defaultReminderMinutes}
        onClose={() => setTaskModalOpen(false)}
        onSave={handleSaveTask}
        onDelete={handleDeleteTask}
      />

      <CategoryModal
        isOpen={catModalOpen}
        editingCategory={editingCategory}
        canDelete={categories.length > 1}
        onClose={() => setCatModalOpen(false)}
        onSave={handleSaveCategory}
        onDelete={handleDeleteCategory}
      />

      <SettingsModal
        isOpen={settingsModalOpen}
        settings={settings}
        categories={categories}
        tasks={tasks}
        onClose={() => setSettingsModalOpen(false)}
        onUpdateSettings={(patch) => setSettings((prev) => ({...prev, ...patch}))}
        onAddCategory={() => {
          setEditingCategory(null);
          setCatModalOpen(true);
        }}
        onEditCategory={(cat) => {
          setEditingCategory(cat);
          setCatModalOpen(true);
        }}
        onImportBackup={handleImportBackup}
      />
    </div>
  );
}
