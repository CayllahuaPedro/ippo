import { useEffect, useState } from "react";
import type { StoredCover } from "../types";

export function useCoverUrl(cover: StoredCover | null): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!cover) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(new Blob([cover.bytes], { type: cover.type }));
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [cover]);

  return url;
}
