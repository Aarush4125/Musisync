import type { ProviderSearchResult, ProviderSong, ProviderStream } from "../models.js";
import { InnerTubeClient } from "./innertube/client.js";
import { extractAudioStream } from "./innertube/parsers/playerParser.js";
import { parseSearchResponse } from "./innertube/parsers/searchParser.js";

export class YouTubeMusicService {
  constructor(private readonly client: InnerTubeClient) {}

  async search(query: string): Promise<ProviderSearchResult> {
    const response = await this.client.request<unknown>("search", { query });
    return parseSearchResponse(response);
  }

  async getTrack(trackId: string): Promise<ProviderSong | null> {
    const response = await this.client.request<{
      videoDetails?: { videoId?: string; title?: string; author?: string; lengthSeconds?: string };
    }>("player", { videoId: trackId });

    const details = response.videoDetails;
    if (!details?.videoId || !details.title) {
      return null;
    }

    return {
      id: details.videoId,
      title: details.title,
      artists: details.author ? [{ name: details.author }] : [],
      durationSeconds: Number(details.lengthSeconds || 0),
      provider: "youtube-music"
    };
  }

  async getStream(trackId: string): Promise<ProviderStream | null> {
    const response = await this.client.request<unknown>("player", { videoId: trackId });
    return extractAudioStream(response);
  }
}
