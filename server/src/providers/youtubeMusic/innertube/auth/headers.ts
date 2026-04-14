import { generateSapisidHash } from "./sapisid.js";

const ORIGIN = "https://music.youtube.com";

function extractCookieValue(cookie: string, key: string): string {
  const match = cookie.match(new RegExp(`${key}=([^;]+)`));
  return match?.[1] ?? "";
}

export function buildHeaders(clientVersion: string, cookies?: string): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Origin": ORIGIN,
    "X-YouTube-Client-Name": "67",
    "X-YouTube-Client-Version": clientVersion
  };

  if (!cookies) {
    return headers;
  }

  const sapisid = extractCookieValue(cookies, "SAPISID") || extractCookieValue(cookies, "__Secure-3PAPISID");
  if (sapisid) {
    headers.Authorization = generateSapisidHash(sapisid, ORIGIN);
  }
  headers.Cookie = cookies;
  return headers;
}
