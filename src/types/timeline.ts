export type Orientation = 'horizontal' | 'vertical';

export type CalendarViewMode = 'day' | 'stacked' | 'week' | 'month';

export type TimeGranularity = 5 | 15 | 30 | 60;

export type TimeFormat = '12h' | '24h';

export type RepeatMode = 'tomorrow' | 'daily' | 'weekly' | 'month';

export type TaskColorId =
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'teal'
  | 'indigo'
  | 'slate';

export interface ColorPaletteEntry {
  id: TaskColorId;
  labelFa: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  dotClass: string;
  hex: string;
}

export interface CategoryItem {
  id: string;
  name: string;
  color: TaskColorId;
  /**
   * Default opt-in setting for new tasks in this category.
   * False by default for general tasks so only user-chosen categories/tasks are tracked.
   */
  trackByDefault: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  /** Date key in local YYYY-MM-DD format */
  date: string;
  /** Minutes from 00:00 (0 to 1435) */
  startMin: number;
  /** Minutes from 00:00 (5 to 1440) */
  endMin: number;
  categoryId: string;
  /** Optional color override; falls back to category color */
  colorOverride?: TaskColorId;
  completed: boolean;
  /**
   * Opt-in flag: whether this task counts toward daily/weekly/monthly category hours.
   * Defaults to false unless category or user opts in.
   */
  trackInStats: boolean;
  notes?: string;
  /** Optional explicit layer index; if undefined, auto-packed into non-overlapping lanes */
  manualLane?: number;
  /** Reminder lead time in minutes before startMin (null = off, 0 = at start, 5/10/15/30 = before) */
  reminderMinutes?: number | null;
}

export interface PositionedTask {
  task: TaskItem;
  /** 0-based non-overlapping lane index */
  lane: number;
  /** Total concurrent lanes in this cluster or day */
  totalLanes: number;
  /** Start percentage (0 - 100) along time axis */
  startPct: number;
  /** Span percentage (0 - 100) along time axis */
  spanPct: number;
}

export interface CategoryStatSummary {
  categoryId: string;
  categoryName: string;
  color: TaskColorId;
  completedMinutes: number;
  plannedMinutes: number;
  completedCount: number;
  totalCount: number;
}

export interface StatsPeriodSummary {
  totalCompletedMinutes: number;
  totalPlannedMinutes: number;
  completedTasksCount: number;
  trackedTasksCount: number;
  byCategory: CategoryStatSummary[];
}

export interface AppSettings {
  orientation: Orientation;
  viewMode: CalendarViewMode;
  granularity: TimeGranularity;
  stackedDaysCount: 3 | 5 | 7;
  theme: 'dark' | 'light';
  showStatsSidebar: boolean;
  timeFormat: TimeFormat;
  zoom: number;
  notificationsEnabled: boolean;
  defaultReminderMinutes: number | null;
  syncKey: string;
  syncServerUrl: string;
  gistToken?: string;
  gistId?: string;
  lastSyncedAt?: string;
}
