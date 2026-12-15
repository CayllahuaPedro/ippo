import { useEffect, useState } from "react";

const SECOND = 1000;

export function useElapsedSeconds() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / SECOND)), SECOND);
    return () => clearInterval(timer);
  }, []);

  return seconds;
}
