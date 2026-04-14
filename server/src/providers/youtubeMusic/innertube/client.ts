import { buildHeaders } from "./auth/headers.js";
import { getContext } from "./context.js";
import { createEndpoints } from "./endpoints.js";
import { HttpClient } from "./http/httpClient.js";

export class InnerTubeClient {
  private readonly http = new HttpClient();

  constructor(
    private readonly apiKey: string,
    private readonly clientVersion: string,
    private readonly cookies?: string
  ) {}

  async request<T>(endpoint: "search" | "player", body: Record<string, unknown>): Promise<T> {
    if (!this.apiKey) {
      throw new Error("YouTube Music provider is not configured.");
    }

    const payload = {
      context: getContext(this.clientVersion),
      ...body
    };

    return this.http.post<T>(
      createEndpoints(this.apiKey)[endpoint],
      payload,
      buildHeaders(this.clientVersion, this.cookies)
    );
  }
}
