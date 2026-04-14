import type { ProviderArtist, ProviderPlaylist, ProviderSearchResult, ProviderSong } from "../../../models.js";

function parseRuns(runs: Array<{ text?: string }> | undefined): string {
  return (runs ?? []).map((run) => run.text ?? "").join("").trim();
}

function parseArtists(raw: unknown): ProviderArtist[] {
  if (!Array.isArray(raw)) {
    return [];
  }

  return raw
    .map((value) => {
      if (!value || typeof value !== "object") {
        return null;
      }
      const run = value as { text?: string; navigationEndpoint?: { browseEndpoint?: { browseId?: string } } };
      if (!run.text) {
        return null;
      }
      return {
        id: run.navigationEndpoint?.browseEndpoint?.browseId,
        name: run.text
      };
    })
    .filter((artist): artist is ProviderArtist => !!artist);
}

function extractRows(data: unknown): Array<Record<string, unknown>> {
  const root = data as {
    contents?: {
      tabbedSearchResultsRenderer?: {
        tabs?: Array<{
          tabRenderer?: {
            content?: {
              sectionListRenderer?: {
                contents?: Array<{
                  musicShelfRenderer?: {
                    contents?: Array<Record<string, unknown>>;
                  };
                }>;
              };
            };
          };
        }>;
      };
    };
  };

  const shelves = root.contents?.tabbedSearchResultsRenderer?.tabs?.flatMap(
    (tab) => tab.tabRenderer?.content?.sectionListRenderer?.contents ?? []
  );

  return shelves?.flatMap((content) => content.musicShelfRenderer?.contents ?? []) ?? [];
}

export function parseSearchResponse(data: unknown): ProviderSearchResult {
  const songs: ProviderSong[] = [];
  const playlists: ProviderPlaylist[] = [];
  const artists: ProviderArtist[] = [];

  for (const row of extractRows(data)) {
    const renderer = row.musicResponsiveListItemRenderer as
      | {
          playlistItemData?: { videoId?: string };
          flexColumns?: Array<{
            musicResponsiveListItemFlexColumnRenderer?: {
              text?: { runs?: Array<{ text?: string; navigationEndpoint?: { browseEndpoint?: { browseId?: string } } }> };
            };
          }>;
          thumbnail?: {
            musicThumbnailRenderer?: {
              thumbnail?: {
                thumbnails?: Array<{ url?: string }>;
              };
            };
          };
          navigationEndpoint?: { watchEndpoint?: { videoId?: string }; browseEndpoint?: { browseId?: string } };
        }
      | undefined;

    if (!renderer) {
      continue;
    }

    const columns = renderer.flexColumns ?? [];
    const title = parseRuns(columns[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs);
    const subtitleRuns = columns[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs ?? [];
    const artworkUrl =
      renderer.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails?.slice(-1)[0]?.url;

    const videoId = renderer.playlistItemData?.videoId ?? renderer.navigationEndpoint?.watchEndpoint?.videoId;
    const browseId = renderer.navigationEndpoint?.browseEndpoint?.browseId;

    if (videoId && title) {
      songs.push({
        id: videoId,
        title,
        artists: parseArtists(subtitleRuns),
        artworkUrl,
        provider: "youtube-music"
      });
      continue;
    }

    if (browseId?.startsWith("VL") && title) {
      playlists.push({
        id: browseId,
        title,
        artworkUrl,
        provider: "youtube-music"
      });
      continue;
    }

    const parsedArtists = parseArtists(subtitleRuns);
    artists.push(...parsedArtists);
  }

  return {
    songs,
    playlists,
    artists,
    raw: data
  };
}
