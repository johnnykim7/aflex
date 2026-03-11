import type { Video } from './utils';

let cachedVideos: Video[] | null = null;

export async function fetchVideos(): Promise<Video[]> {
  if (cachedVideos) return cachedVideos;
  const res = await fetch('/api/videos');
  const items = await res.json();
  if (Array.isArray(items)) cachedVideos = items;
  return cachedVideos || [];
}

export function invalidateCache() {
  cachedVideos = null;
}

export async function uploadVideo(
  file: File,
  category: string,
  uploadKey?: string,
): Promise<Video> {
  const form = new FormData();
  form.append('file', file);
  form.append('category', category);

  const headers: Record<string, string> = {};
  if (uploadKey) headers['x-upload-key'] = uploadKey;

  const res = await fetch('/api/videos', { method: 'POST', headers, body: form });
  if (res.status === 403) throw new Error('AUTH_FAILED');
  if (!res.ok) throw new Error('UPLOAD_FAILED');
  invalidateCache();
  return res.json();
}

// ---- Runway API ----

export interface RunwayTask {
  id: string;
  status: 'PENDING' | 'RUNNING' | 'THROTTLED' | 'SUCCEEDED' | 'FAILED';
  output?: string[];
  failure?: string;
  progress?: number;
}

export async function runwayGenerate(params: {
  prompt: string;
  image_url?: string;
  duration?: number;
  ratio?: string;
}): Promise<RunwayTask> {
  const res = await fetch('/api/runway/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Generation failed' }));
    throw new Error(err.detail || 'Generation failed');
  }
  return res.json();
}

export async function runwayStatus(taskId: string): Promise<RunwayTask> {
  const res = await fetch(`/api/runway/status/${taskId}`);
  if (!res.ok) throw new Error('Status check failed');
  return res.json();
}

export async function runwayDownload(taskId: string): Promise<{ filename: string; path: string }> {
  const res = await fetch(`/api/runway/download/${taskId}`, { method: 'POST' });
  if (!res.ok) throw new Error('Download failed');
  return res.json();
}

// ---- Video Editing API ----

export async function editTrim(params: {
  filename: string;
  start: number;
  end: number;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/trim', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Trim failed');
  return res.json();
}

export async function editOverlay(params: {
  filename: string;
  text: string;
  position?: string;
  font_size?: number;
  color?: string;
  start?: number;
  end?: number;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/overlay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Overlay failed');
  return res.json();
}

export async function editConcat(params: {
  filenames: string[];
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/concat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Concat failed');
  return res.json();
}

export async function publishToCreative(filename: string): Promise<Video> {
  const res = await fetch('/api/edit/publish', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename }),
  });
  if (!res.ok) throw new Error('Publish failed');
  invalidateCache();
  return res.json();
}
