import { serverConfig } from "../config.js";
import { ProviderRegistry } from "./registry.js";
import { InnerTubeClient } from "./youtubeMusic/innertube/client.js";
import { YouTubeMusicProvider } from "./youtubeMusic/provider.js";
import { YouTubeMusicService } from "./youtubeMusic/service.js";

export function createProviderRegistry() {
  const registry = new ProviderRegistry();

  const youTubeMusicEnabled = !!serverConfig.youTubeMusicApiKey;
  const youTubeMusicClient = new InnerTubeClient(
    serverConfig.youTubeMusicApiKey,
    serverConfig.youTubeMusicClientVersion,
    serverConfig.youTubeMusicCookies
  );

  registry.register(
    new YouTubeMusicProvider(new YouTubeMusicService(youTubeMusicClient), youTubeMusicEnabled)
  );

  return registry;
}
