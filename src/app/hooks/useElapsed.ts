import { useEffect, useState } from 'react';

// Milliseconds since `active` turned true; resets to 0 when it turns false.
export function useElapsed(active: boolean, tickMs = 1000): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!active) { setElapsed(0); return; }
    const start = Date.now();
    setElapsed(0);
    const timer = setInterval(() => setElapsed(Date.now() - start), tickMs);
    return () => clearInterval(timer);
  }, [active, tickMs]);
  return elapsed;
}
