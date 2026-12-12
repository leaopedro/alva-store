import type { Product } from '@alva/contracts';
import { Icon } from '../../ui/brand';
import controls from '../../ui/controls.module.css';
import { categoryLabels, formatPrice, productPrice, validSwatch } from './presentation';
import { ProductLink } from './product-link';
import { ProductMedia } from './product-media';
import styles from './catalog.module.css';
import { storefrontBrand } from '../../config/storefront-brand';

export function ProductCard({ product }: { product: Product }) {
  const price = productPrice(product);
  const soldOut = product.variants.every(variant => variant.availability === 'unavailable');
  return <article className={styles.card} aria-label={product.name}>
    <div className={styles.photo}>
      <ProductLink product={product} className={styles.photoLink} label={`Ver ${product.name}`}><ProductMedia product={product}/></ProductLink>
      {product.tags[0] && <span className={styles.tag}>{product.tags[0]}</span>}
      <button type="button" className={styles.heart} disabled aria-label={storefrontBrand.copy.favoriteActionUnavailable(product.name)} title={storefrontBrand.copy.favoriteActionTitle}><Icon name="heart"/></button>
    </div>
    <div className={styles.productTitle}><h3><ProductLink product={product}>{product.name}</ProductLink></h3><p className={styles.price}>{price.variable && <span>A partir de </span>}{formatPrice(price.minor)}</p></div>
    <p className={styles.category}>{categoryLabels[product.category]}</p>
    <div className={styles.swatches} aria-label="Cores ilustrativas">{product.decorativeSwatches.filter(swatch => validSwatch(swatch.color)).map((swatch, index) => <span key={`${swatch.color}-${index}`} style={{ backgroundColor: swatch.color }} title={swatch.label} role="img" aria-label={swatch.label}/>)}</div>
    {soldOut && <p className={styles.soldOut}>Esgotado</p>}
    <ProductLink product={product} className={`${controls.button} ${controls.secondary} ${styles.productButton}`}>Ver produto<span className="sr-only">: {product.name}</span></ProductLink>
  </article>;
}
