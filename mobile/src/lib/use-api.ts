import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from './api';

/** Loads `path` whenever the screen gains focus, and again every `pollMs` while it stays focused. */
export function useApi<T>(path: string, pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const request = ++latest.current;
    try {
      const result = await api<T>('GET', path);
      // A slower, older answer must not replace a newer one.
      if (request !== latest.current) return;
      setData(result);
      setError(null);
    } catch (e) {
      if (request === latest.current) setError(errorMessage(e));
    }
  }, [path]);

  // Not useFocusEffect: it misses the focus of a screen opened by a guard's redirectTo.
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    const tick = async () => {
      await reload();
      if (active && pollMs) timer = setTimeout(tick, pollMs);
    };
    void tick();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [focused, reload, pollMs]);

  return { data, error, reload };
}
