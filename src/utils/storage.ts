import type {AppSettings, CategoryItem, TaskItem} from '../types/timeline';
import {addDays, toDateKey} from './timeUtils';

const TASKS_KEY = 'zamannegar_tasks_v1';
const CATEGORIES_KEY = 'zamannegar_categories_v1';
const SETTINGS_KEY = 'zamannegar_settings_v1';

function generateSyncCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'ZN-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const DEFAULT_SETTINGS: AppSettings = {
  orientation: 'horizontal',
  viewMode: 'day',
  granularity: 15,
  stackedDaysCount: 3,
  theme: 'dark',
  showStatsSidebar: true,
  timeFormat: '12h',
  zoom: 1,
  notificationsEnabled: true,
  defaultReminderMinutes: 5,
  syncKey: '',
  syncServerUrl: typeof window !== 'undefined' ? window.location.origin : '',
};

export function ensureSyncKey(settings: AppSettings): AppSettings {
  if (settings.syncKey && settings.syncKey.trim().length >= 4) return settings;
  return {...settings, syncKey: generateSyncCode()};
}

export const DEFAULT_CATEGORIES: CategoryItem[] = [
  {id: 'cat-sleep', name: 'خواب و استراحت', color: 'slate', trackByDefault: false},
  {id: 'cat-class', name: 'کلاس و دانشگاه', color: 'blue', trackByDefault: false},
  {id: 'cat-lang', name: 'مطالعه زبان', color: 'emerald', trackByDefault: true},
  {id: 'cat-study', name: 'درس و مطالعه', color: 'violet', trackByDefault: true},
  {id: 'cat-work', name: 'کار و پروژه', color: 'amber', trackByDefault: false},
  {id: 'cat-sport', name: 'ورزش', color: 'teal', trackByDefault: false},
];

export function buildSeedTasks(todayKey: string = toDateKey(new Date())): TaskItem[] {
  const yesterday = addDays(todayKey, -1);
  const tomorrow = addDays(todayKey, 1);

  return [
    {
      id: 'seed-1',
      title: 'خواب',
      date: todayKey,
      startMin: 0,
      endMin: 405, // 06:45
      categoryId: 'cat-sleep',
      completed: true,
      trackInStats: false,
      notes: 'خواب شبانه',
    },
    {
      id: 'seed-2',
      title: 'صبحانه و مرور برنامه',
      date: todayKey,
      startMin: 420, // 07:00
      endMin: 465, // 07:45
      categoryId: 'cat-work',
      completed: true,
      trackInStats: false,
    },
    {
      id: 'seed-3',
      title: 'کلاس تخصصی',
      date: todayKey,
      startMin: 600, // 10:00
      endMin: 720, // 12:00
      categoryId: 'cat-class',
      completed: false,
      trackInStats: false,
      notes: 'لایه‌بندی همزمان با مطالعه زبان',
    },
    {
      id: 'seed-4',
      title: 'مطالعه زبان',
      date: todayKey,
      startMin: 600, // 10:00
      endMin: 720, // 12:00
      categoryId: 'cat-lang',
      completed: true,
      trackInStats: true,
      notes: 'تمرین لیسنینگ و لغت',
    },
    {
      id: 'seed-5',
      title: 'مطالعه درس اصلی',
      date: todayKey,
      startMin: 840, // 14:00
      endMin: 960, // 16:00
      categoryId: 'cat-study',
      completed: true,
      trackInStats: true,
    },
    {
      id: 'seed-6',
      title: 'تمرین زبان (مکالمه)',
      date: todayKey,
      startMin: 1050, // 17:30
      endMin: 1110, // 18:30
      categoryId: 'cat-lang',
      completed: false,
      trackInStats: true,
    },
    {
      id: 'seed-7',
      title: 'ورزش عصرگاهی',
      date: todayKey,
      startMin: 1125, // 18:45
      endMin: 1185, // 19:45
      categoryId: 'cat-sport',
      completed: false,
      trackInStats: false,
    },
    {
      id: 'seed-8',
      title: 'مطالعه زبان',
      date: yesterday,
      startMin: 540, // 09:00
      endMin: 600, // 10:00
      categoryId: 'cat-lang',
      completed: true,
      trackInStats: true,
    },
    {
      id: 'seed-9',
      title: 'کلاس آنلاین',
      date: tomorrow,
      startMin: 570, // 09:30
      endMin: 690, // 11:30
      categoryId: 'cat-class',
      completed: false,
      trackInStats: false,
    },
    {
      id: 'seed-10',
      title: 'مطالعه زبان',
      date: tomorrow,
      startMin: 600, // 10:00
      endMin: 660, // 11:00
      categoryId: 'cat-lang',
      completed: false,
      trackInStats: true,
    },
  ];
}

export function loadTasks(): TaskItem[] {
  try {
    const raw = localStorage.getItem(TASKS_KEY);
    if (!raw) {
      const seed = buildSeedTasks();
      localStorage.setItem(TASKS_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : buildSeedTasks();
  } catch {
    return buildSeedTasks();
  }
}

export function saveTasks(tasks: TaskItem[]): void {
  try {
    localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  } catch {
    // ignore storage quota errors
  }
}

export function loadCategories(): CategoryItem[] {
  try {
    const raw = localStorage.getItem(CATEGORIES_KEY);
    if (!raw) {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(DEFAULT_CATEGORIES));
      return DEFAULT_CATEGORIES;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export function saveCategories(categories: CategoryItem[]): void {
  try {
    localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
  } catch {
    // ignore
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return {...DEFAULT_SETTINGS, ...JSON.parse(raw)};
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}
