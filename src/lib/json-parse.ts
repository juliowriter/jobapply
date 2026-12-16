// MariaDB + Drizzle returns JSON columns as strings.
// This helper safely parses them.
export function parseJson<T>(val: unknown, fallback: T): T {
  if (typeof val === "string") {
    try {
      return JSON.parse(val);
    } catch {
      return fallback;
    }
  }
  return (val as T) ?? fallback;
}
