import { withRetry } from "./retry.js";

const BASE_URL = "https://music.youtube.com/youtubei/v1/";

export class HttpClient {
  async post<T>(endpoint: string, data: unknown, headers: Record<string, string>): Promise<T> {
    return withRetry(async () => {
      const response = await fetch(new URL(endpoint, BASE_URL), {
        method: "POST",
        headers,
        body: JSON.stringify(data)
      });

      if (!response.ok) {
        throw new Error(`InnerTube request failed (${response.status})`);
      }

      return response.json() as Promise<T>;
    });
  }
}
