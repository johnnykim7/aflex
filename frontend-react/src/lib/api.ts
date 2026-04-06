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

// ---- Advanced Editing API ----

export interface VideoInfo {
  duration: number;
  width: number;
  height: number;
  fps: number;
  codec: string;
  has_audio: boolean;
  bitrate: number;
  size: number;
}

export async function getVideoInfo(filename: string): Promise<VideoInfo> {
  const res = await fetch(`/api/edit/video-info/${encodeURIComponent(filename)}`);
  if (!res.ok) throw new Error('Failed to get video info');
  return res.json();
}

export async function editSpeed(params: {
  filename: string;
  speed: number;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/speed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Speed change failed');
  return res.json();
}

export async function editColor(params: {
  filename: string;
  brightness?: number;
  contrast?: number;
  saturation?: number;
  gamma?: number;
  temperature?: number;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/color', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Color adjust failed');
  return res.json();
}

export async function editFilter(params: {
  filename: string;
  preset: string;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/filter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Filter failed');
  return res.json();
}

export async function getFilterPresets(): Promise<Record<string, string>> {
  const res = await fetch('/api/edit/filter-presets');
  if (!res.ok) throw new Error('Failed to get presets');
  return res.json();
}

export async function editFade(params: {
  filename: string;
  fade_in?: number;
  fade_out?: number;
  fade_color?: string;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/fade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Fade failed');
  return res.json();
}

export async function editCrop(params: {
  filename: string;
  x: number;
  y: number;
  width: number;
  height: number;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/crop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Crop failed');
  return res.json();
}

export async function editResize(params: {
  filename: string;
  width: number;
  height: number;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/resize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Resize failed');
  return res.json();
}

export async function editTransform(params: {
  filename: string;
  rotate?: number;
  flip_h?: boolean;
  flip_v?: boolean;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/transform', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Transform failed');
  return res.json();
}

export async function editAudio(params: {
  filename: string;
  volume?: number;
  mute?: boolean;
  fade_in?: number;
  fade_out?: number;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/audio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Audio adjust failed');
  return res.json();
}

export async function editReverse(params: {
  filename: string;
  include_audio?: boolean;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/reverse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Reverse failed');
  return res.json();
}

export async function editBoomerang(params: {
  filename: string;
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/boomerang', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Boomerang failed');
  return res.json();
}

export async function editPipeline(params: {
  filename: string;
  operations: Record<string, unknown>[];
}): Promise<{ filename: string }> {
  const res = await fetch('/api/edit/pipeline', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Pipeline failed');
  return res.json();
}

// ---- Face Swap API ----

export interface FaceSwapResult {
  filename: string;
  artist_id: string;
  artist_name: string;
  mode: string;
  blend: number;
  mock: boolean;
}

export interface DemoArtist {
  id: string;
  name: string;
  gender: string;
  style: string;
  image?: string;
}

export async function faceSwap(params: {
  filename: string;
  artist_id: string;
  mode?: string;
  blend?: number;
}): Promise<FaceSwapResult> {
  const res = await fetch('/api/edit/faceswap', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Face swap failed');
  return res.json();
}

export async function fetchArtists(): Promise<DemoArtist[]> {
  const res = await fetch('/api/artists');
  if (!res.ok) throw new Error('Failed to fetch artists');
  return res.json();
}

// ---- Seed API ----

export async function seedSamples(): Promise<{ created: string[]; total: number }> {
  const res = await fetch('/api/seed/samples', { method: 'POST' });
  if (!res.ok) throw new Error('Seed failed');
  invalidateCache();
  return res.json();
}

export async function seedProjects(): Promise<{ created: number }> {
  const res = await fetch('/api/seed/projects', { method: 'POST' });
  if (!res.ok) throw new Error('Seed projects failed');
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

// ---- v3 Project API ----

import type { Project, WorkflowData, Asset, Job } from './types';

export async function fetchProjects(): Promise<Project[]> {
  const res = await fetch('/api/projects');
  if (!res.ok) throw new Error('Failed to fetch projects');
  return res.json();
}

export async function createProject(title: string, description?: string): Promise<Project> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, description }),
  });
  if (!res.ok) throw new Error('Failed to create project');
  return res.json();
}

export async function fetchProject(id: number): Promise<Project> {
  const res = await fetch(`/api/projects/${id}`);
  if (!res.ok) throw new Error('Failed to fetch project');
  return res.json();
}

export async function updateProject(
  id: number,
  data: Partial<Pick<Project, 'title' | 'description'>>,
): Promise<Project> {
  const res = await fetch(`/api/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update project');
  return res.json();
}

export async function deleteProject(id: number): Promise<void> {
  const res = await fetch(`/api/projects/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete project');
}

export async function fetchWorkflow(projectId: number): Promise<WorkflowData> {
  const res = await fetch(`/api/projects/${projectId}/workflow`);
  if (!res.ok) throw new Error('Failed to fetch workflow');
  return res.json();
}

export async function saveWorkflow(projectId: number, data: WorkflowData): Promise<void> {
  const res = await fetch(`/api/projects/${projectId}/workflow`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ data }),
  });
  if (!res.ok) throw new Error('Failed to save workflow');
}

// ---- v3 Asset API ----

export async function fetchAssets(params?: {
  type?: string;
  sort?: string;
  limit?: number;
}): Promise<Asset[]> {
  const sp = new URLSearchParams();
  if (params?.type) sp.set('type', params.type);
  if (params?.sort) sp.set('sort', params.sort);
  if (params?.limit) sp.set('limit', String(params.limit));
  const qs = sp.toString();
  const res = await fetch(`/api/assets${qs ? `?${qs}` : ''}`);
  if (!res.ok) throw new Error('Failed to fetch assets');
  return res.json();
}

export async function uploadAsset(file: File, projectId?: number): Promise<Asset> {
  const form = new FormData();
  form.append('file', file);
  if (projectId != null) form.append('project_id', String(projectId));
  const res = await fetch('/api/assets', { method: 'POST', body: form });
  if (!res.ok) throw new Error('Failed to upload asset');
  return res.json();
}

export async function deleteAsset(id: number): Promise<void> {
  const res = await fetch(`/api/assets/${id}`, { method: 'DELETE' });
  if (!res.ok) throw new Error('Failed to delete asset');
}

export async function fetchProjectAssets(projectId: number): Promise<Asset[]> {
  const res = await fetch(`/api/projects/${projectId}/assets`);
  if (!res.ok) throw new Error('Failed to fetch project assets');
  return res.json();
}

// ---- v3 Job API ----

export async function createJob(projectId: number): Promise<Job> {
  const res = await fetch(`/api/projects/${projectId}/jobs`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to create job');
  return res.json();
}

export async function fetchJob(jobId: number): Promise<Job> {
  const res = await fetch(`/api/jobs/${jobId}`);
  if (!res.ok) throw new Error('Failed to fetch job');
  return res.json();
}

export async function cancelJob(jobId: number): Promise<void> {
  const res = await fetch(`/api/jobs/${jobId}/cancel`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to cancel job');
}

export async function fetchProjectJobs(projectId: number): Promise<Job[]> {
  const res = await fetch(`/api/projects/${projectId}/jobs`);
  if (!res.ok) throw new Error('Failed to fetch project jobs');
  return res.json();
}

// ---- v3 Adapter API ----

export async function fetchAdapters(): Promise<Record<string, unknown>[]> {
  const res = await fetch('/api/adapters');
  if (!res.ok) throw new Error('Failed to fetch adapters');
  return res.json();
}
