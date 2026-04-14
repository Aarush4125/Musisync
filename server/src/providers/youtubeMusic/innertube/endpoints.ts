export const createEndpoints = (apiKey: string) => ({
  search: `search?key=${apiKey}`,
  player: `player?key=${apiKey}`
});
