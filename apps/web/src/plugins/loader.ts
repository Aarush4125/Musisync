import type { Plugin, PluginContext } from "./types";

export function loadPlugins(plugins: Plugin[], context: PluginContext): () => void {
  const cleanups: Array<() => void> = [];

  for (const plugin of plugins) {
    try {
      const cleanup = plugin.init(context);
      if (typeof cleanup === "function") {
        cleanups.push(() => {
          try {
            cleanup();
          } catch (error) {
            // eslint-disable-next-line no-console
            console.error(`[plugin:${plugin.name}] cleanup failed`, error);
          }
        });
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(`[plugin:${plugin.name}] initialization failed`, error);
    }
  }

  return () => {
    for (const cleanup of cleanups) {
      cleanup();
    }
  };
}
