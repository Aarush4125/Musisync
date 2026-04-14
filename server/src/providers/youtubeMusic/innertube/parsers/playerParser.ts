import type { ProviderStream } from "../../../models.js";

export function extractAudioStream(playerResponse: unknown): ProviderStream | null {
  const response = playerResponse as {
    streamingData?: {
      adaptiveFormats?: Array<{
        mimeType?: string;
        url?: string;
        bitrate?: number;
      }>;
    };
    videoDetails?: {
      videoId?: string;
      title?: string;
      author?: string;
      lengthSeconds?: string;
    };
  };

  const formats = response.streamingData?.adaptiveFormats ?? [];
  const audio = formats.find((format) => format.mimeType?.includes("audio"));
  if (!audio?.url) {
    return null;
  }
  return {
    url: audio.url,
    mimeType: audio.mimeType,
    bitrate: audio.bitrate
  };
}
