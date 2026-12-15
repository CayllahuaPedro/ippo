import { useCallback, useEffect, useState } from "react";

/** A flag that turns itself off `ms` after the last `flash()`, for toasts. */
export function useFlash(ms: number) {
  const [flashes, setFlashes] = useState<number | null>(null);

  useEffect(() => {
    if (flashes === null) return;
    const timer = setTimeout(() => setFlashes(null), ms);
    return () => clearTimeout(timer);
  }, [flashes, ms]);

  const flash = useCallback(() => setFlashes((previous) => (previous ?? 0) + 1), []);
  return { shown: flashes !== null, flash };
}
