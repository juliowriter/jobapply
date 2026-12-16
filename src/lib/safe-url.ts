import { lookup } from "dns/promises";
import net from "net";

/**
 * SSRF protection for server-side fetching of user- or third-party-supplied URLs.
 *
 * Only public http(s) URLs on standard web ports are allowed. Hostnames are
 * resolved and every resolved address must be public (no loopback, private,
 * link-local / cloud-metadata, CGNAT, multicast, etc.).
 *
 * Known residual risk: DNS rebinding between our lookup and the actual
 * connection. Acceptable here because the response is only used as job text.
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443"]);

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

function inCidr4(ip: string, base: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

const PRIVATE_V4: Array<[string, number]> = [
  ["0.0.0.0", 8], // "this" network
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // CGNAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local (incl. 169.254.169.254 metadata)
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // TEST-NET-1
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // TEST-NET-2
  ["203.0.113.0", 24], // TEST-NET-3
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved + broadcast
];

/** Expand an IPv6 address to 8 groups of 4 hex digits. */
function expandIpv6(ip: string): string[] | null {
  let addr = ip.toLowerCase();
  const zone = addr.indexOf("%");
  if (zone !== -1) addr = addr.slice(0, zone);

  // Embedded IPv4 (e.g. ::ffff:1.2.3.4)
  const lastColon = addr.lastIndexOf(":");
  const tail = addr.slice(lastColon + 1);
  if (net.isIPv4(tail)) {
    const n = ipv4ToInt(tail);
    addr = addr.slice(0, lastColon + 1) + ((n >>> 16).toString(16)) + ":" + ((n & 0xffff).toString(16));
  }

  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const head = halves[0] ? halves[0].split(":") : [];
  const rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 1 && missing !== 0) return null;
  const groups = [...head, ...Array(halves.length === 2 ? missing : 0).fill("0"), ...rest];
  if (groups.length !== 8) return null;
  return groups.map((g) => g.padStart(4, "0"));
}

export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    return PRIVATE_V4.some(([base, bits]) => inCidr4(ip, base, bits));
  }
  if (net.isIPv6(ip)) {
    const g = expandIpv6(ip);
    if (!g) return true; // unparseable → treat as unsafe
    const first = parseInt(g[0], 16);
    const all = g.join("");
    if (all === "0".repeat(32)) return true; // ::
    if (all === "0".repeat(31) + "1") return true; // ::1
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((first & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    // IPv4-mapped (::ffff:a.b.c.d) / IPv4-compatible (::a.b.c.d) / NAT64 (64:ff9b::/96)
    const isMapped = g.slice(0, 5).every((x) => x === "0000") && (g[5] === "ffff" || g[5] === "0000");
    const isNat64 = g[0] === "0064" && g[1] === "ff9b" && g.slice(2, 6).every((x) => x === "0000");
    if (isMapped || isNat64) {
      const v4 = [g[6].slice(0, 2), g[6].slice(2), g[7].slice(0, 2), g[7].slice(2)]
        .map((h) => parseInt(h, 16))
        .join(".");
      return isPrivateAddress(v4);
    }
    return false;
  }
  return true; // not an IP at all → unsafe
}

/**
 * Throws UnsafeUrlError unless `rawUrl` is a public http(s) URL.
 * Returns the parsed URL.
 */
export async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new UnsafeUrlError("Invalid URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UnsafeUrlError("Only http and https URLs are allowed");
  }
  if (url.username || url.password) {
    throw new UnsafeUrlError("URLs with credentials are not allowed");
  }
  if (!ALLOWED_PORTS.has(url.port)) {
    throw new UnsafeUrlError("Non-standard ports are not allowed");
  }

  // URL keeps IPv6 literals in brackets
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new UnsafeUrlError("This address is not allowed");
  }

  let addresses: string[];
  if (net.isIP(host)) {
    addresses = [host];
  } else {
    try {
      const results = await lookup(host, { all: true, verbatim: true });
      addresses = results.map((r) => r.address);
    } catch {
      throw new UnsafeUrlError("Could not resolve host");
    }
  }

  if (addresses.length === 0 || addresses.some(isPrivateAddress)) {
    throw new UnsafeUrlError("This address is not allowed");
  }

  return url;
}

/**
 * fetch() that validates the URL and every redirect hop with assertPublicHttpUrl.
 */
export async function safeFetch(rawUrl: string, init: RequestInit = {}, maxRedirects = 5): Promise<Response> {
  let current = rawUrl;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    await assertPublicHttpUrl(current);
    const res = await fetch(current, { ...init, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) return res;
      current = new URL(location, current).toString();
      continue;
    }
    return res;
  }
  throw new UnsafeUrlError("Too many redirects");
}

/**
 * Cached per-request URL check for Puppeteer request interception.
 * Returns true if the browser may load this URL.
 */
export function createBrowserRequestGuard(): (url: string) => Promise<boolean> {
  const cache = new Map<string, boolean>();
  return async (rawUrl: string) => {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      return false;
    }
    if (parsed.protocol === "data:" || parsed.protocol === "blob:" || rawUrl === "about:blank") return true;
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const key = `${parsed.protocol}//${parsed.host}`;
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    let ok = true;
    try {
      await assertPublicHttpUrl(rawUrl);
    } catch {
      ok = false;
    }
    cache.set(key, ok);
    return ok;
  };
}
