import type { Plugin } from "./types";

export const loggerPlugin: Plugin = {
  name: "logger-plugin",
  init(context) {
    if (!context.isDev) {
      return;
    }

    const unsubPlayer = context.playerEngine.onAdapterEvent((event) => {
      // eslint-disable-next-line no-console
      console.debug("[plugin:logger][player-event]", event);
    });

    const unsubSync = context.syncEngine.onMessage((message) => {
      // eslint-disable-next-line no-console
      console.debug("[plugin:logger][sync-message]", message.type);
    });

    return () => {
      unsubPlayer();
      unsubSync();
    };
  }
};
