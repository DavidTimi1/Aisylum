import { checkAIAvailability, downloadAIModel, type AI_APIS, type AIAvailability } from '@/lib/built-in-ai';
import { useState, useEffect, useCallback, type DependencyList } from 'react';


/**
 * Hook to track availability and downloading state for AI APIs
 */
export function useAIAvailability(apiName: keyof typeof AI_APIS) {
  const [availability, setAvailability] = useState<AIAvailability>('unavailable');
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const checkAvailability = useCallback(async () => {
    try {
      const result = await checkAIAvailability(apiName);

      if (result) {
        setAvailability(result);
      } else {
        setAvailability('unavailable');
      }

    } catch (err) {
      setError(err as Error);
      setAvailability('unavailable');
    }
  }, [apiName]);

  const downloadModel = useCallback(async () => {
    setIsDownloading(true);
    setDownloadProgress(0);
    setError(null);
    try {
      await downloadAIModel(apiName, (progress) => {
        setDownloadProgress(Math.round(progress * 100));
      });
      await checkAvailability();
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsDownloading(false);
    }
  }, [apiName, checkAvailability]);

  useEffect(() => {
    checkAvailability();
  }, [checkAvailability]);

  return {
    availability,
    isAvailable: availability === 'available',
    needsDownload: availability === 'downloadable',
    isDownloading,
    downloadProgress,
    error,
    checkAvailability,
    downloadModel
  };
}


/**
 * Hook for managing AI sessions with automatic cleanup
 */
export function useAISession<T extends { destroy?: () => void }>(
  createSession: () => Promise<T>,
  dependencies: DependencyList = []
) {
  const [session, setSession] = useState<T | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const create = useCallback(async () => {
    setIsCreating(true);
    setError(null);
    try {
      const newSession = await createSession();
      setSession(newSession);
      return newSession;
    } catch (err) {
      setError(err as Error);
      throw err;
    } finally {
      setIsCreating(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createSession, ...dependencies]);

  const destroy = useCallback(() => {
    if (session && typeof session.destroy === 'function') {
      session.destroy();
    }
    setSession(null);
  }, [session]);

  useEffect(() => {
    return () => {
      destroy();
    };
  }, [destroy]);

  return { session, isCreating, error, create, destroy };
}
