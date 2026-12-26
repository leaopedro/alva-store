import { createHmac, timingSafeEqual } from 'node:crypto';
import { CART_COOKIE_NAME, ContextSchema, type CartView, type CartViewV2 } from '@alva/contracts';
import { EncryptJWT, jwtDecrypt } from 'jose';
import { z } from 'zod';
import type { ApiConfig } from '../config.js';

const cookieLifetime = 24 * 60 * 60;
const reviewLifetime = 5 * 60;
const version = 'alva-fixture-cart-v1';
const header = { typ: 'alva-cart+jwt', alg: 'dir', enc: 'A256GCM' } as const;
const claims = z.object({
  sub: z.string().min(1).max(2048), context: ContextSchema, exp: z.number().int().positive(),
  revision: z.number().int().nonnegative().optional(), lastIntentId: z.uuid().nullable().optional(),
});

export type CartIdentity = { id: string; context: string; expiresAt: number; revision?: number; lastIntentId?: string | null };
type Snapshot = Pick<CartView, 'revision' | 'lines' | 'subtotal' | 'units' | 'requiresReview'>
  | Pick<CartViewV2, 'revision' | 'lastIntentId' | 'lines' | 'cost' | 'units' | 'requiresReview'>;
const nowSeconds = () => Math.floor(Date.now() / 1000);

function cookieValue(rawCookies?: string) {
  const values = (rawCookies ?? '').split(';').map(part => part.trim())
    .filter(part => part.split('=', 1)[0]?.trim() === CART_COOKIE_NAME);
  if (values.length === 0) return undefined;
  if (values.length !== 1) return '';
  return values[0]!.slice(CART_COOKIE_NAME.length + 1);
}

export function cartIdentity(config: ApiConfig) {
  const scope = `${config.ALVA_DEPLOYMENT_ENV}:${config.ALVA_PUBLIC_ORIGIN}`;
  const cookieKey = Buffer.from(config.ALVA_CART_COOKIE_KEY, 'hex');
  const reviewKey = Buffer.from(config.ALVA_CART_REVIEW_KEY, 'hex');

  function signature(identity: CartIdentity, view: Snapshot, expiry: number, cartVersion: 'v1' | 'v2' = 'v1') {
    const payload = cartVersion === 'v1'
      ? [version, scope, expiry, identity.id, identity.context, view]
      : [`${version}-v2`, scope, expiry, identity.id, identity.context, view];
    return createHmac('sha256', reviewKey)
      .update(JSON.stringify(payload))
      .digest();
  }

  return {
    expiry: () => nowSeconds() + cookieLifetime,
    async issue(identity: CartIdentity) {
      const envelope = await new EncryptJWT({
        context: identity.context,
        ...(identity.revision === undefined ? {} : { revision: identity.revision }),
        ...(identity.lastIntentId === undefined ? {} : { lastIntentId: identity.lastIntentId }),
      })
        .setProtectedHeader(header).setIssuer(version).setAudience(scope)
        .setSubject(identity.id).setExpirationTime(identity.expiresAt).encrypt(cookieKey);
      return `${CART_COOKIE_NAME}=${envelope}; Path=/; Max-Age=${cookieLifetime}; Secure; HttpOnly; SameSite=Lax`;
    },
    expire() {
      return `${CART_COOKIE_NAME}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;
    },
    async read(rawCookies?: string): Promise<CartIdentity | null | 'invalid'> {
      const envelope = cookieValue(rawCookies);
      if (envelope === undefined) return null;
      if (envelope.length > 2048 || !/^[\w-]+\.\.[\w-]+\.[\w-]+\.[\w-]+$/.test(envelope)) return 'invalid';
      // Reject alternate encodings of the same bytes before authentication.
      if (envelope.split('.').some(part => Buffer.from(part, 'base64url').toString('base64url') !== part)) return 'invalid';
      try {
        const { payload, protectedHeader } = await jwtDecrypt(envelope, cookieKey, {
          issuer: version, audience: scope, keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'],
        });
        const result = claims.safeParse(payload);
        if (protectedHeader.typ !== header.typ || !result.success) return 'invalid';
        const { sub, context, exp, revision, lastIntentId } = result.data;
        return {
          id: sub, context, expiresAt: exp,
          ...(revision === undefined ? {} : { revision }),
          ...(lastIntentId === undefined ? {} : { lastIntentId }),
        };
      } catch {
        return 'invalid';
      }
    },
    review(identity: CartIdentity, view: Snapshot, cartVersion: 'v1' | 'v2' = 'v1') {
      const expiry = Math.min(identity.expiresAt, nowSeconds() + reviewLifetime);
      return `${expiry}.${signature(identity, view, expiry, cartVersion).toString('base64url')}`;
    },
    matchesReview(token: string, identity: CartIdentity, view: Snapshot, cartVersion: 'v1' | 'v2' = 'v1') {
      if (!/^\d{1,12}\.[\w-]{43}$/.test(token)) return false;
      const [expiryText, mac] = token.split('.') as [string, string];
      const expiry = Number(expiryText);
      if (expiry <= nowSeconds() || expiry > identity.expiresAt) return false;
      const received = Buffer.from(mac, 'base64url');
      return received.toString('base64url') === mac && timingSafeEqual(received, signature(identity, view, expiry, cartVersion));
    },
  };
}
