export function getContext(clientVersion: string) {
  return {
    client: {
      clientName: "WEB_REMIX",
      clientVersion,
      platform: "DESKTOP",
      hl: "en",
      gl: "US"
    }
  };
}
