const LOCAL_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
];

export function resolveAllowedOrigins(configuredOrigins: string | undefined): string[] {
  const environmentOrigins = (configuredOrigins ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  return Array.from(new Set([...environmentOrigins, ...LOCAL_ORIGINS]));
}
