import { ProductSchema, type Product } from '@alva/contracts';

export const FIXTURE_DATA_VERSION = 'alva-demo-v1';

const entries = [
  ['solar', 'biquini-solar', 'Biquíni Solar', 'beachwear', 21990, ['P', 'M', 'G', 'GG'], ['DESTAQUE'], ['#D75C2F', '#E4941B', '#397D7D']],
  ['mare', 'kimono-mare', 'Kimono Maré', 'moda', 28990, ['P', 'M', 'G'], ['NOVIDADE'], ['#D75C2F', '#E4941B', '#FCF8F0']],
  ['onda', 'anel-onda', 'Anel Onda', 'pratas', 15990, ['16', '18', '20'], ['PRATA 925'], ['#C0C0C0']],
  ['mata', 'biquini-mata', 'Biquíni Mata', 'beachwear', 19990, ['P', 'M', 'G', 'GG'], [], ['#747B41', '#E4941B']],
  ['aurora', 'conjunto-aurora', 'Conjunto Aurora', 'moda', 32990, ['P', 'M', 'G'], [], ['#B796BD', '#FCF8F0']],
  ['lua', 'argolas-lua', 'Argolas Lua', 'pratas', 18990, ['Único'], ['PRATA 925'], ['#C0C0C0']],
  ['raiz', 'bolsa-raiz', 'Bolsa Raiz', 'acessorios', 24990, ['Único'], ['NOVIDADE'], ['#D8C8AE', '#D75C2F']],
  ['sol-mar', 'lenco-sol-mar', 'Lenço Sol & Mar', 'acessorios', 8990, ['Único'], [], ['#D75C2F', '#E4941B', '#397D7D']],
  ['brisa', 'chapeu-brisa', 'Chapéu Brisa', 'acessorios', 16990, ['Único'], [], ['#D8C8AE', '#747B41']],
] as const;

/** Illustrative source §6.4 data only; none is approved launch merchandise. */
export function baselineFixtureProducts(): Product[] {
  return entries.map(([key, slug, name, category, minor, sizes, tags, colors]) => ProductSchema.parse({
    id: `fixture-product-${key}`,
    slug,
    name,
    category,
    description: key === 'solar'
      ? 'Biquíni cortininha com amarrações ajustáveis e estampa floral colorida.'
      : 'Produto ilustrativo para testes. Informações comerciais ainda não aprovadas.',
    images: [{ url: `/fixtures/${slug}.webp`, alt: `${name} — imagem ilustrativa`, width: 512, height: 512 }],
    variants: sizes.map((size) => ({
      id: `fixture-variant-${key}-${size.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()}`,
      sku: `FIXTURE-${key.toUpperCase()}-${size.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()}`,
      options: [{ name: 'Tamanho', value: size }],
      price: { currency: 'BRL', minor },
      availability: 'available',
    })),
    decorativeSwatches: colors.map((color, index) => ({ label: `Cor ilustrativa ${index + 1}`, color })),
    tags,
    characteristics: [],
  }));
}

/** Raw adversarial input is server-only; renderable strings must remain text. */
export function hostileFixtureProduct(): unknown {
  const first = baselineFixtureProducts()[0];
  if (!first) throw new Error('Missing fixture baseline.');
  return {
    ...first,
    name: '<script>globalThis.__alvaInjected = true</script>',
    description: '<img src=x onerror="globalThis.__alvaInjected = true">',
    tags: ['<a href="javascript:alert(1)">Oferta</a>'],
    characteristics: [{ label: '<svg onload="alert(1)">', value: '<iframe src="javascript:alert(1)"></iframe>' }],
    images: [
      { url: 'javascript:alert(1)', alt: '<img onerror="alert(1)">', width: 512, height: 512 },
      { url: 'http://images.alva.invalid/insecure.webp', alt: 'Insecure fixture media', width: 512, height: 512 },
      { url: 'https://unapproved.alva.invalid/product.webp', alt: 'Unapproved fixture media', width: 512, height: 512 },
      { url: '//unapproved.alva.invalid/product.webp', alt: 'Protocol-relative media', width: 512, height: 512 },
    ],
    decorativeSwatches: [
      { label: 'Unsafe style', color: 'red;background-image:url(javascript:alert(1))' },
      { label: 'Cor ilustrativa válida', color: '#D75C2F' },
    ],
  };
}
