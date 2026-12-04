/**
 * Vercel serverless function entry point. Vercel does not wire up Angular's compiled
 * `server.mjs` automatically, so this hands every request off to it. `vercel.json` rewrites
 * all paths to this function; `reqHandler` then serves prerendered HTML, performs SSR, or
 * serves a static file, depending on each route's configured render mode.
 */
export default async function handler(req, res) {
  const { reqHandler } = await import('../dist/lunch-voting/server/server.mjs');
  return reqHandler(req, res);
}
