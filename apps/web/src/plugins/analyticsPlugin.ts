import type { Plugin } from "./types";

interface AnalyticsSnapshot {
  plays: number;
  pauses: number;
  seeks: number;
}

export const analyticsPlugin: Plugin = {
  name: "playback-analytics-plugin",
  init(context) {
    const stats: AnalyticsSnapshot = {
      plays: 0,
      pauses: 0,
      seeks: 0
    };

    const emit = () => {
      context.uiHooks.emit("analytics:update", { ...stats });
    };

    const unsub = context.playerEngine.onAdapterEvent((event) => {
      if (event.type === "state") {
        if (event.state === "playing") {
          stats.plays += 1;
        } else {
          stats.pauses += 1;
        }
        emit();
      }

      if (event.type === "seeked") {
        stats.seeks += 1;
        emit();
      }
    });

    emit();
    return () => {
      unsub();
    };
  }
};
