'use client';

import Image from 'next/image';
import { useState } from 'react';
import type { Product } from '@alva/contracts';
import { permittedCatalogMedia } from './presentation';
import styles from './catalog.module.css';

function LoadedMedia({ image, name }: { image: Product['images'][number]; name: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className={styles.imagePlaceholder}>Imagem indisponível.</span>;
  return <Image src={image.url} alt={image.alt || name} width={image.width} height={image.height} unoptimized loading="lazy" onError={() => setFailed(true)}/>;
}

export function ProductMedia({ product }: { product: Product }) {
  const image = product.images.find(image => permittedCatalogMedia(image.url));
  return <CatalogMedia image={image} name={product.name}/>;
}

export function CatalogMedia({ image, name }: { image?: Product['images'][number]; name: string }) {
  return image && permittedCatalogMedia(image.url)
    ? <LoadedMedia key={image.url} image={image} name={name}/>
    : <span className={styles.imagePlaceholder}>Imagem indisponível.</span>;
}
