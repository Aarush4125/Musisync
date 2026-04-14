import crypto from "node:crypto";

export function generateSapisidHash(sapisid: string, origin: string) {
  const timestamp = Math.floor(Date.now() / 1000);
  const input = `${timestamp} ${sapisid} ${origin}`;
  const hash = crypto.createHash("sha1").update(input).digest("hex");
  return `SAPISIDHASH ${timestamp}_${hash}`;
}
