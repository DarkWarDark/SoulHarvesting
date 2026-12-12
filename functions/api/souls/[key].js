/**
 * Cloudflare Pages Function: /api/souls/:key
 * ------------------------------------------
 * Dynamic route handler for GET /api/souls/<key> and PUT /api/souls/<key>.
 * Delegates to shared logic in functions/api/souls.js.
 */

import { handleSoulGet, handleSoulPut } from '../souls.js';

export async function onRequestGet({ request, env, params }) {
  return handleSoulGet(request, env, params && params.key ? String(params.key) : '');
}

export async function onRequestPut({ request, env, params }) {
  return handleSoulPut(request, env, params && params.key ? String(params.key) : '');
}
