import type {AppSettings, CategoryItem, TaskItem} from '../types/timeline';

export interface SyncPayload {
  syncId?: string;
  updatedAt: string;
  tasks: TaskItem[];
  categories: CategoryItem[];
  settings?: Partial<AppSettings> | null;
}

export async function pushToSyncServer(
  serverUrl: string,
  syncKey: string,
  payload: Omit<SyncPayload, 'syncId' | 'updatedAt'>
): Promise<{ok: boolean; updatedAt?: string; error?: string}> {
  const base = (serverUrl || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '');
  const cleanKey = syncKey.trim();
  if (!base || cleanKey.length < 4) {
    return {ok: false, error: 'آدرس سرور یا کد همگام‌سازی معتبر نیست.'};
  }
  try {
    const res = await fetch(`${base}/api/sync/${encodeURIComponent(cleanKey)}`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return {ok: false, error: data?.error || 'خطا در ارسال به سرور.'};
    }
    return {ok: true, updatedAt: data.updatedAt};
  } catch {
    return {ok: false, error: 'ارتباط با سرور برقرار نشد.'};
  }
}

export async function pullFromSyncServer(
  serverUrl: string,
  syncKey: string
): Promise<{ok: boolean; data?: SyncPayload; error?: string}> {
  const base = (serverUrl || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '');
  const cleanKey = syncKey.trim();
  if (!base || cleanKey.length < 4) {
    return {ok: false, error: 'آدرس سرور یا کد همگام‌سازی معتبر نیست.'};
  }
  try {
    const res = await fetch(`${base}/api/sync/${encodeURIComponent(cleanKey)}`);
    const data = await res.json();
    if (!res.ok) {
      return {ok: false, error: data?.error || 'خطا در دریافت از سرور.'};
    }
    return {ok: true, data};
  } catch {
    return {ok: false, error: 'ارتباط با سرور برقرار نشد.'};
  }
}

export async function pushToGitHubGist(
  token: string,
  gistId: string | undefined,
  payload: Omit<SyncPayload, 'syncId'>
): Promise<{ok: boolean; gistId?: string; error?: string}> {
  const cleanToken = token.trim();
  if (!cleanToken) return {ok: false, error: 'توکن GitHub وارد نشده است.'};
  try {
    const url = gistId?.trim()
      ? `https://api.github.com/gists/${encodeURIComponent(gistId.trim())}`
      : 'https://api.github.com/gists';
    const method = gistId?.trim() ? 'PATCH' : 'POST';
    const res = await fetch(url, {
      method,
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        description: 'ZamanNegar Timeline Cloud Backup',
        public: false,
        files: {
          'zamannegar-sync.json': {
            content: JSON.stringify(payload, null, 2),
          },
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      return {ok: false, error: data?.message || 'خطا در ذخیره در GitHub Gist'};
    }
    return {ok: true, gistId: data.id};
  } catch {
    return {ok: false, error: 'خطای شبکه در اتصال به GitHub'};
  }
}

export async function pullFromGitHubGist(
  token: string,
  gistId: string
): Promise<{ok: boolean; data?: SyncPayload; error?: string}> {
  const cleanId = gistId.trim();
  if (!cleanId) return {ok: false, error: 'شناسه Gist وارد نشده است.'};
  try {
    const headers: Record<string, string> = {Accept: 'application/vnd.github+json'};
    if (token.trim()) headers.Authorization = `Bearer ${token.trim()}`;
    const res = await fetch(`https://api.github.com/gists/${encodeURIComponent(cleanId)}`, {headers});
    const data = await res.json();
    if (!res.ok) {
      return {ok: false, error: data?.message || 'خطا در دریافت از GitHub Gist'};
    }
    const content = data?.files?.['zamannegar-sync.json']?.content;
    if (!content) {
      return {ok: false, error: 'فایل زمان‌نگار در این Gist یافت نشد.'};
    }
    const parsed = JSON.parse(content);
    return {ok: true, data: parsed};
  } catch {
    return {ok: false, error: 'خطای شبکه در اتصال به GitHub'};
  }
}
