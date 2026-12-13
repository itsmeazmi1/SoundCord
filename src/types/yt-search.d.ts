declare module "yt-search" {
  export interface YtSearchVideoItem {
    type?: string;
    videoId: string;
    url: string;
    title: string;
    description?: string;
    image?: string;
    thumbnail?: string;
    seconds: number;
    timestamp?: string;
    duration?: {
      seconds: number;
      timestamp: string;
    };
    views?: number;
    author?: {
      name: string;
      url?: string;
    };
  }

  export interface YtSearchVideoMetadata {
    videoId: string;
    url: string;
    title: string;
    seconds: number;
    duration?: {
      seconds: number;
      timestamp: string;
    };
    author?: {
      name: string;
      url?: string;
    };
  }

  export interface YtSearchResult {
    videos: YtSearchVideoItem[];
  }

  function ytSearch(query: string): Promise<YtSearchResult>;
  function ytSearch(options: { videoId: string }): Promise<YtSearchVideoMetadata>;
  export = ytSearch;
}
