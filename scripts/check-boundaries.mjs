import { readdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
async function sources(path) { const result = []; for (const entry of await readdir(path, { withFileTypes: true })) { if (['node_modules', '.next', 'dist'].includes(entry.name)) continue; const full = `${path}/${entry.name}`; if (entry.isDirectory()) result.push(...await sources(full)); else if (/\.(tsx?|mjs)$/.test(entry.name)) result.push([full, await readFile(full, 'utf8')]); } return result; }
for (const [path, text] of await sources('apps/web')) {
 assert(!/['"]use server['"]/.test(text), `${path}: Server Actions are outside the explicit ingress boundary`);
 assert(!/apps\/api|commerce\/adapter|jose|ALVA_PROVIDER|ALVA_CART_(?:COOKIE|REVIEW)_KEY/.test(text), `${path}: server commerce boundary violation`);
 if (/['"]use client['"]/.test(text)) assert(!/server\/|SERVICE_.*TOKEN|process\.env/.test(text), `${path}: client secret/server import`);
}
const checkout = await readFile('apps/web/app/api/checkout/route.ts', 'utf8');
assert(checkout.includes("mutate(request, 'checkout')") && !/export.*(?:GET|HEAD|OPTIONS)/.test(checkout));
for (const [path, text] of await sources('packages/contracts/src')) assert(!/process\.env|fastify|next\/|jose|commerce\/adapter/.test(text), `${path}: contracts must contain public wire schemas only`);
console.info('ALVA boundaries: explicit POST handoff ingress; no Server Actions/client commerce imports.');
