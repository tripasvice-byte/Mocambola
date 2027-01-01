import { useEffect, useState } from 'react';

/**
 * Lightweight 1-second wall-clock ticker used only while live displays are active.
 */
export function useLiveNow(active: boolean): number {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [active]);

  return now;
}
