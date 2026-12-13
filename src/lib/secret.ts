export const SESSION_COOKIE = "pv_session";
export const DEFAULT_SESSION_HOURS = 8;

/**
 * JWT signing secret. In production set AUTH_SECRET in the environment
 * (see docs/INSTALLATION.md). The fallback keeps local evaluation working.
 */
export function getSecret(): Uint8Array {
  const raw =
    process.env.AUTH_SECRET ||
    "paradise-voteroll-local-secret-change-in-production-0f8a2c";
  return new TextEncoder().encode(raw);
}
