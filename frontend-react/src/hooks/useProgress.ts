import { useCallback } from 'react';
import { LS_PREFIX, formatTime } from '../lib/utils';
import type { Progress } from '../lib/utils';

export function useProgress() {
  const lsKey = (filename: string) => LS_PREFIX + filename;

  const loadProgress = useCallback((filename: string): Progress | null => {
    try {
      const raw = localStorage.getItem(lsKey(filename));
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return null;
      return obj;
    } catch {
      return null;
    }
  }, []);

  const saveProgress = useCallback(
    (filename: string, currentTime: number, duration: number) => {
      try {
        const payload = {
          t: Number.isFinite(currentTime) ? currentTime : 0,
          d: Number.isFinite(duration) ? duration : null,
          updated: Date.now(),
        };
        localStorage.setItem(lsKey(filename), JSON.stringify(payload));
      } catch {
        // ignore quota / private mode
      }
    },
    [],
  );

  const clearProgress = useCallback((filename: string) => {
    try {
      localStorage.removeItem(lsKey(filename));
    } catch {}
  }, []);

  const shouldResume = useCallback((p: Progress | null): boolean => {
    if (!p) return false;
    const t = Number(p.t || 0);
    const d = Number(p.d || 0);
    if (!Number.isFinite(t) || t < 5) return false;
    if (!Number.isFinite(d) || d <= 0) return true;
    return t < Math.max(0, d - 3);
  }, []);

  return { loadProgress, saveProgress, clearProgress, shouldResume, formatTime };
}
