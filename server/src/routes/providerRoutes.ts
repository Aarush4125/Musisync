import type { Express } from "express";
import type { ProviderRegistry } from "../providers/registry.js";

export function registerProviderRoutes(app: Express, registry: ProviderRegistry): void {
  app.get("/api/providers", (_req, res) => {
    res.json({ providers: registry.list() });
  });

  app.get("/api/providers/:providerId/search", async (req, res) => {
    const provider = registry.get(req.params.providerId);
    if (!provider) {
      res.status(404).json({ error: "Provider not found." });
      return;
    }

    const query = String(req.query.q || "").trim();
    if (!query) {
      res.status(400).json({ error: "Query is required." });
      return;
    }

    try {
      const result = await provider.search(query);
      res.json(result);
    } catch (error) {
      res.status(502).json({ error: (error as Error).message });
    }
  });

  app.get("/api/providers/:providerId/tracks/:trackId", async (req, res) => {
    const provider = registry.get(req.params.providerId);
    if (!provider) {
      res.status(404).json({ error: "Provider not found." });
      return;
    }

    try {
      const track = await provider.getTrack(req.params.trackId);
      if (!track) {
        res.status(404).json({ error: "Track not found." });
        return;
      }
      res.json(track);
    } catch (error) {
      res.status(502).json({ error: (error as Error).message });
    }
  });

  app.get("/api/providers/:providerId/tracks/:trackId/stream", async (req, res) => {
    const provider = registry.get(req.params.providerId);
    if (!provider) {
      res.status(404).json({ error: "Provider not found." });
      return;
    }

    try {
      const stream = await provider.getStream(req.params.trackId);
      if (!stream) {
        res.status(404).json({ error: "Stream not found." });
        return;
      }
      res.json(stream);
    } catch (error) {
      res.status(502).json({ error: (error as Error).message });
    }
  });
}
