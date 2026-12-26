import type { CSSProperties } from 'react';

/** Store identity and theme settings. Product taxonomy and fixture catalog data live separately. */
const identity = {
  name: 'ALVA',
  location: {
    short: 'Praia do Rosa, SC',
    name: 'Praia do Rosa',
    municipality: 'Imbituba',
    state: 'Santa Catarina',
    country: 'Brasil',
  },
};

/**
 * Rebrand here: identity, copy, palette, fonts, and logo asset path are centralized.
 * Replace the logo asset when the identity changes; fixture/product data stays separate.
 */
export const storefrontBrand = {
  ...identity,
  tagline: 'Vista sua natureza.',
  logo: {
    src: '/brand/alva.svg',
    alt: `${identity.name} · ${identity.location.name}`,
    width: 500,
    height: 395,
  },
  assets: {
    favicon: '/brand/alva-mark.svg',
    campaign: {
      mobile: '/fixtures/campaign-768.webp',
      desktop: '/fixtures/campaign-1536.webp',
      alt: 'Imagem conceitual de campanha: modelo com biquíni floral diante do mar.',
      width: 1536,
      height: 1024,
      caption: 'Imagem conceitual · demonstração',
    },
    storefront: {
      illustration: '/fixtures/store-concept.webp',
      alt: 'Ilustração conceitual de uma boutique litorânea com portas teal e plantas.',
      width: 627,
      height: 627,
    },
  },
  metadata: {
    title: `${identity.name} · ${identity.location.name} — demonstração`,
    description: `Roupas, moda praia, pratas e acessórios. Loja de teste da ${identity.name} ${identity.location.name}; produtos, preços e imagens ilustrativos.`,
  },
  copy: {
    heroEyebrow: 'NOVA COLEÇÃO',
    heroTitle: 'Verão',
    heroTitleEmphasis: 'no Rosa.',
    heroDescription: 'Biquínis, roupas, pratas e acessórios para os dias de sol.',
    aboutHeadingPrefix: 'Oi, somos',
    aboutDescription: `Uma loja de roupas, biquínis, acessórios e pratas na ${identity.location.name}.`,
    aboutValues: 'Gostamos de cores, estampas e peças que dão para usar na praia e no dia a dia.',
    newsletterEyebrow: 'FIQUE POR DENTRO',
    newsletterTitle: `Novidades da ${identity.name}`,
    newsletterDescription: 'Receba novidades e avisos de novas coleções.',
    demoNotice: 'Loja de teste · Produtos e preços ilustrativos',
    catalogDemoNotice: 'Ambiente de demonstração. Produtos e preços ilustrativos.',
    catalogPreviewNotice: 'Prévia do catálogo Shopify. Sacola e compras indisponíveis neste ambiente.',
    shopifyTestNotice: 'Ambiente de teste Shopify/Appmax. Uma confirmação de pagamento pode criar um pedido de teste e alterar o estoque.',
    searchDemoNotice: 'Produtos e preços ilustrativos.',
    productAddToBagLabel: 'Adicionar à sacola',
    bagDemoNotice: 'Sacola de demonstração. Produtos e preços ilustrativos. Nenhum pagamento será cobrado.',
    bagEmptyTitle: 'Sua sacola está vazia.',
    bagEmptyText: 'Você ainda não adicionou nenhum produto.',
    favoritesEmptyTitle: 'Você ainda não tem favoritos.',
    favoritesEmptyText: 'Salve produtos para consultar depois.',
    productDemoNotice: 'Loja de teste · Produtos e preços ilustrativos. Sacola e favoritos estão vinculados a este navegador.',
    favoriteAddLabel: (productName: string) => `Adicionar aos favoritos: ${productName}`,
    favoriteRemoveLabel: (productName: string) => `Remover dos favoritos: ${productName}`,
    favoritesLabel: 'Meus favoritos',
    bagLabel: 'Sacola',
    newsletterDemoLegend: 'Newsletter de demonstração',
    newsletterSubmitLabel: 'Quero receber',
    newsletterUnavailableNotice: 'Demonstração · cadastro indisponível. Não envia e-mails.',
    deliveryIllustrativeNotice: 'Os valores exibidos no protótipo são ilustrativos.',
    campaignCaption: identity.location.short.toLocaleUpperCase('pt-BR').replace(', SC', ' · SC'),
    storeIllustrationCaption: `Ilustração conceitual · não é uma foto da loja ${identity.name}.`,
    contactLocation: `Estamos na ${identity.location.name}, em ${identity.location.municipality}, ${identity.location.state}.`,
    contactAvailability: 'Os canais de atendimento serão divulgados em breve.',
  },
  theme: {
    colors: {
      page: '#FCF8F0',
      surface: '#F7F0E4',
      coral: '#D75C2F',
      sun: '#E4941B',
      olive: '#747B41',
      ocean: '#397D7D',
      primaryText: '#47392D',
      secondaryText: '#76695D',
      border: '#E0D5C5',
      onBrand: '#FFF8EC',
      footer: '#EFE4D0',
      primaryHover: '#BB4C29',
      productPlaceholder: '#EEE6DA',
      overlayText: '#221B14',
    },
    typography: {
      body: 'Arial, Helvetica, sans-serif',
      editorial: "Palatino, 'Palatino Linotype', 'Book Antiqua', Georgia, serif",
    },
  },
} as const;

export const storefrontBrandStyle = {
  '--background-page': storefrontBrand.theme.colors.page,
  '--background-surface': storefrontBrand.theme.colors.surface,
  '--brand-coral': storefrontBrand.theme.colors.coral,
  '--brand-sun': storefrontBrand.theme.colors.sun,
  '--brand-olive': storefrontBrand.theme.colors.olive,
  '--brand-ocean': storefrontBrand.theme.colors.ocean,
  '--text-primary': storefrontBrand.theme.colors.primaryText,
  '--text-secondary': storefrontBrand.theme.colors.secondaryText,
  '--border-subtle': storefrontBrand.theme.colors.border,
  '--text-on-brand': storefrontBrand.theme.colors.onBrand,
  '--background-footer': storefrontBrand.theme.colors.footer,
  '--action-primary-hover': storefrontBrand.theme.colors.primaryHover,
  '--product-placeholder': storefrontBrand.theme.colors.productPlaceholder,
  '--overlay-text': storefrontBrand.theme.colors.overlayText,
  '--overlay-label-background': `rgba(${hexToRgb(storefrontBrand.theme.colors.overlayText)}, .72)`,
  '--overlay-backdrop': `rgba(${hexToRgb(storefrontBrand.theme.colors.overlayText)}, .48)`,
  '--overlay-shadow': `0 16px 60px rgba(${hexToRgb(storefrontBrand.theme.colors.overlayText)}, .22)`,
  '--hero-shade-desktop': `linear-gradient(90deg, rgba(${hexToRgb(storefrontBrand.theme.colors.overlayText)}, .48), rgba(${hexToRgb(storefrontBrand.theme.colors.overlayText)}, .12) 55%, transparent 80%)`,
  '--hero-shade-mobile': `linear-gradient(0deg, rgba(${hexToRgb(storefrontBrand.theme.colors.overlayText)}, .78), rgba(${hexToRgb(storefrontBrand.theme.colors.overlayText)}, .25) 55%, transparent 80%)`,
  '--font-body': storefrontBrand.theme.typography.body,
  '--font-editorial': storefrontBrand.theme.typography.editorial,
} as CSSProperties & Record<string, string>;

function hexToRgb(hex: string) {
  const normalized = hex.replace('#', '');
  const value = Number.parseInt(normalized, 16);
  return `${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}`;
}
