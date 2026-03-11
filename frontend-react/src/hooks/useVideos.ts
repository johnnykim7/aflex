import { useState, useEffect, useCallback } from 'react';
import { fetchVideos, invalidateCache } from '../lib/api';
import type { Video } from '../lib/utils';

export function useVideos() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const items = await fetchVideos();
      setVideos(items);
    } catch (e) {
      console.error('Failed to load videos', e);
    } finally {
      setLoading(false);
    }
  }, []);

  const refresh = useCallback(async () => {
    invalidateCache();
    await load();
  }, [load]);

  useEffect(() => {
    load();
  }, [load]);

  return { videos, loading, refresh };
}
