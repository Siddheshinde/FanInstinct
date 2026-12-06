import { useEffect, useState } from "react";
import { clampCursor } from "../engine/match";
import type { Match } from "../types/match";

function replayKey(match: Match) {
  return `faninstinct-replay:${match.id}:${match.start.balls}`;
}

function startingCursor(match: Match) {
  try {
    const saved = sessionStorage.getItem(replayKey(match));
    if (saved !== null && /^\d+$/.test(saved))
      return clampCursor(match, Number(saved));
  } catch {
    /* Playback also works when browser storage is disabled. */
  }
  // Enter at the end of the 15th over. All earlier recorded balls are available to inspect.
  const nextOver = match.deliveries.findIndex(
    (delivery) => delivery.over >= 15,
  );
  return nextOver > 0 ? nextOver : 0;
}

export function useReplay(match: Match) {
  const [cursor, setCursor] = useState(() => startingCursor(match));
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const end = cursor >= match.deliveries.length;

  useEffect(() => {
    try {
      sessionStorage.setItem(replayKey(match), String(cursor));
    } catch {
      /* Optional. */
    }
    if (end) setPlaying(false);
    if (!playing || end) return;
    const timer = window.setTimeout(
      () => setCursor((n) => clampCursor(match, n + 1)),
      1500 / speed,
    );
    return () => window.clearTimeout(timer);
  }, [cursor, playing, speed, end, match]);

  function seek(next: number) {
    setPlaying(false);
    setCursor(clampCursor(match, next));
  }
  return {
    cursor,
    playing: playing && !end,
    speed,
    setSpeed,
    end,
    seek,
    toggle() {
      if (end) {
        setCursor(0);
        setPlaying(true);
      } else setPlaying((value) => !value);
    },
    pause: () => setPlaying(false),
    next: () => seek(cursor + 1),
    previous: () => seek(cursor - 1),
    reset: () => seek(0),
  };
}
