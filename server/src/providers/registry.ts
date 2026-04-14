import type { MusicProvider, ProviderSummary } from "./contracts.js";

export class ProviderRegistry {
  private readonly providers = new Map<string, MusicProvider>();

  register(provider: MusicProvider): void {
    this.providers.set(provider.id, provider);
  }

  list(): ProviderSummary[] {
    return Array.from(this.providers.values()).map((provider) => provider.getSummary());
  }

  get(providerId: string): MusicProvider | undefined {
    return this.providers.get(providerId);
  }
}
