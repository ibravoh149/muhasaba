import { useEffect, useState } from "react";

export function useIsPastMs(targetMs: number): boolean {
  const [isPast, setIsPast] = useState(false);

  useEffect(() => {
    if (targetMs === 0) return;
    const check = () => setIsPast(Date.now() >= targetMs);
    // Fire once shortly after mount (100 ms), then every 30 s
    const timeout = setTimeout(check, 100);
    const interval = setInterval(check, 30_000);
    return () => {
      clearTimeout(timeout);
      clearInterval(interval);
    };
  }, [targetMs]);

  return isPast;
}
