import type { PlaybackEngine } from "@musisync/player";
import type { ServerToClientMessage } from "@musisync/types";
import type { SyncClient } from "../lib/syncClient";

export interface UiHooks {
  emit: (event: string, payload?: unknown) => void;
  on: (event: string, handler: (payload: unknown) => void) => () => void;
}

export interface PluginContext {
  playerEngine: PlaybackEngine;
  syncEngine: SyncClient;
  uiHooks: UiHooks;
  isDev: boolean;
}

export interface Plugin {
  name: string;
  init(context: PluginContext): void | (() => void);
}

export type SyncMessageListener = (message: ServerToClientMessage) => void;
