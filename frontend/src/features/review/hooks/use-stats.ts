import { useCallback, useEffect, useRef, useState } from "react";
import { createStatsClient } from "../model/stats-client";
import type { DeckListStatus, Stats, StatsClient } from "../types";

const defaultClient = createStatsClient();

export function useStats(client: StatsClient = defaultClient) {
  const [status, setStatus] = useState<DeckListStatus>("loading");
  const [stats, setStats] = useState<Stats | null>(null);
  const [deck, setDeck] = useState<string | null>(null);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const request = ++latest.current;
    try {
      const loaded = await client.stats(deck);
      if (request !== latest.current) return;
      if (loaded === "signed-out") return setStatus("signed-out");
      setStats(loaded);
      setStatus("ready");
    } catch (error) {
      if (request !== latest.current) return;
      console.error("[ippo] could not load the statistics", error);
      setStatus("failed");
    }
  }, [client, deck]);

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(() => {
    setStatus("loading");
    void load();
  }, [load]);

  return { status, stats, deck, setDeck, reload };
}
