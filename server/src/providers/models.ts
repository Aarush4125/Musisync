export interface ProviderArtist {
  id?: string;
  name: string;
}

export interface ProviderSong {
  id: string;
  title: string;
  artists: ProviderArtist[];
  durationText?: string;
  durationSeconds?: number;
  artworkUrl?: string;
  provider: string;
}

export interface ProviderPlaylist {
  id: string;
  title: string;
  trackCount?: number;
  artworkUrl?: string;
  provider: string;
}

export interface ProviderSearchResult {
  songs: ProviderSong[];
  playlists: ProviderPlaylist[];
  artists: ProviderArtist[];
  raw?: unknown;
}

export interface ProviderStream {
  url: string;
  mimeType?: string;
  bitrate?: number;
}
