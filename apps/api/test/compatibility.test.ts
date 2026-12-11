import { describe, expect, it } from 'vitest';
import { AddCartLineSchema, CatalogResponseSchema, CheckoutRequestSchema, CreateCartSchema, ErrorResponseSchema, HealthResponseSchema, NewsletterRequestSchema, ProductSchema, SetCartQuantitySchema } from '@alva/contracts';
import { baselineFixtureProducts } from '../src/commerce/fixture-data.js';

describe('additive v1 compatibility', () => {
  it('accepts and strips new response fields throughout a catalog snapshot', () => {
    const product = baselineFixtureProducts()[0]!;
    const extended = {
      ...product,
      addedProductField: 'new backend metadata',
      images: product.images.map(image => ({ ...image, addedImageField: true })),
      variants: product.variants.map(variant => ({
        ...variant,
        addedVariantField: true,
        options: variant.options.map(option => ({ ...option, addedOptionField: true })),
        price: { ...variant.price, addedMoneyField: true },
      })),
      decorativeSwatches: product.decorativeSwatches.map(swatch => ({ ...swatch, addedSwatchField: true })),
      characteristics: [{ label: 'Exemplo', value: 'Ilustrativo', addedCharacteristicField: true }],
    };
    const expected = { ...product, characteristics: [{ label: 'Exemplo', value: 'Ilustrativo' }] };
    expect(ProductSchema.parse(extended)).toEqual(expected);
    expect(CatalogResponseSchema.parse({ products: [extended], total: 1, nextCursor: null, addedCatalogField: true }))
      .toEqual({ products: [expected], total: 1, nextCursor: null });
  });

  it('keeps health and error responses compatible without retaining unknown fields', () => {
    expect(HealthResponseSchema.parse({ status: 'ok', contractVersion: 'v1', addedField: true }))
      .toEqual({ status: 'ok', contractVersion: 'v1' });
    const error = { code: 'unavailable', message: 'Tente novamente.', reference: '00000000-0000-4000-8000-000000000001' };
    expect(ErrorResponseSchema.parse({ error: { ...error, addedDetail: true }, addedEnvelopeField: true }))
      .toEqual({ error });
  });

  it('still rejects invalid required values and unknown state semantics', () => {
    const product = baselineFixtureProducts()[0]!;
    expect(ProductSchema.safeParse({ ...product, variants: [{ ...product.variants[0], price: { currency: 'BRL', minor: -1 } }] }).success).toBe(false);
    expect(ProductSchema.safeParse({ ...product, variants: [{ ...product.variants[0], availability: 'future-state' }] }).success).toBe(false);
    expect(CatalogResponseSchema.safeParse({ products: [product], nextCursor: null }).success).toBe(false);
    expect(HealthResponseSchema.safeParse({ status: 'ok', contractVersion: 'v2' }).success).toBe(false);
    expect(ErrorResponseSchema.safeParse({ error: { code: 'future-state', message: 'Exemplo', reference: '00000000-0000-4000-8000-000000000001' } }).success).toBe(false);
  });

  it('does not loosen mutation request allowlists', () => {
    const target = { variantId: 'fixture-variant-solar-m', quantity: 1, context: '00000000-0000-4000-8000-000000000002' };
    const cases = [
      [CreateCartSchema, target],
      [AddCartLineSchema, { ...target, reviewToken: 'fixture-review' }],
      [SetCartQuantitySchema, { quantity: 1, context: target.context, reviewToken: 'fixture-review' }],
      [CheckoutRequestSchema, { reviewToken: 'fixture-review' }],
      [NewsletterRequestSchema, { email: 'fixture@example.invalid', policyReference: 'fixture-policy' }],
    ] as const;
    for (const [schema, input] of cases) {
      expect(schema.safeParse(input).success).toBe(true);
      expect(schema.safeParse({ ...input, injectedField: true }).success).toBe(false);
    }
  });
});
