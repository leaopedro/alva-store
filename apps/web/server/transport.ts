import 'server-only';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { ErrorResponseSchema } from '@alva/contracts';
import type { WebConfig } from './config';

export const PRIVATE_CACHE = 'private, no-store';
export class RequestBodyError extends Error {
  constructor(readonly status: 400 | 413, readonly code: 'invalid_request' | 'too_large') { super(code); }
}
export function unavailable(status = 503, code: 'unavailable' | 'forbidden' | 'invalid_request' | 'too_large' | 'timeout' = 'unavailable') {
  return Response.json({ error: { code, message: 'Não foi possível carregar agora.', reference: randomUUID() } }, { status, headers: { 'Cache-Control': PRIVATE_CACHE } });
}
async function limitedText(body: ReadableStream<Uint8Array> | null, limit: number): Promise<string> {
  if (!body) return '';
  const reader = body.getReader(); const parts: Uint8Array[] = []; let size = 0;
  try { while (true) { const chunk = await reader.read(); if (chunk.done) break; size += chunk.value.byteLength; if (size > limit) throw new RequestBodyError(413, 'too_large'); parts.push(chunk.value); } }
  finally { await reader.cancel(); reader.releaseLock(); }
  return Buffer.concat(parts).toString('utf8');
}
export async function requestBody(request: Request, schema: z.ZodType) {
  let value: unknown;
  try { value = JSON.parse(await limitedText(request.body, 16384)); }
  catch (error) { if (error instanceof RequestBodyError) throw error; throw new RequestBodyError(400, 'invalid_request'); }
  return schema.safeParse(value);
}
export async function callApi(config: WebConfig, input: { path: string; method: 'GET' | 'POST' | 'PUT'; readScope: boolean; body?: unknown; schema?: z.ZodType }) {
  // Paths originate only from explicit route mappings, never arbitrary browser URLs.
  const headers = new Headers({ authorization: `Bearer ${input.readScope ? config.ALVA_SERVICE_READ_TOKEN : config.ALVA_SERVICE_OPERATIONS_TOKEN}`, accept: 'application/json', 'x-alva-contract-version': 'v1' });
  if (input.body !== undefined) { headers.set('content-type', 'application/json'); headers.set('x-alva-origin', config.ALVA_PUBLIC_ORIGIN); headers.set('x-alva-fetch-site', 'same-origin'); }
  try {
    const response = await fetch(new URL(input.path, config.ALVA_API_URL), { method: input.method, headers, body: input.body === undefined ? undefined : JSON.stringify(input.body), redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!response.headers.get('content-type')?.startsWith('application/json')) return unavailable();
    const json: unknown = JSON.parse(await limitedText(response.body, 1048576));
    if (response.status === 200 && input.schema) {
      const parsed = input.schema.safeParse(json); if (!parsed.success) return unavailable();
      return Response.json(parsed.data, { headers: { 'Cache-Control': PRIVATE_CACHE } });
    }
    if ([400, 401, 403, 404, 413, 429, 503, 504].includes(response.status)) {
      const error = ErrorResponseSchema.safeParse(json);
      if (error.success) {
        const headers = new Headers({ 'Cache-Control': PRIVATE_CACHE });
        if (response.status === 429) {
          const retryAfter = response.headers.get('retry-after');
          if (retryAfter && /^\d{1,4}$/.test(retryAfter) && Number(retryAfter) <= 3600) headers.set('Retry-After', retryAfter);
        }
        return Response.json(error.data, { status: response.status === 401 ? 503 : response.status, headers });
      }
    }
    return unavailable();
  } catch { return unavailable(); }
}
