import { useEffect } from "react";

const EDITABLE = "input, textarea, select, [contenteditable]";

export function useKeyShortcut(key: string, onPress: () => void, enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (event.key.toLowerCase() !== key) return;
      if (event.target instanceof HTMLElement && event.target.closest(EDITABLE)) return;
      event.preventDefault();
      onPress();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [key, onPress, enabled]);
}
