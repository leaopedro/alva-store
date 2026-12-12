'use client';

import Image from 'next/image';
import { useState } from 'react';
import { storefrontBrand } from '../config/storefront-brand';
import styles from './home-sections.module.css';

export function CampaignMedia() {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <picture className={styles.heroMedia}>
    <source media="(max-width: 720px)" srcSet={storefrontBrand.assets.campaign.mobile}/>
    <Image src={storefrontBrand.assets.campaign.desktop} alt={storefrontBrand.assets.campaign.alt} width={storefrontBrand.assets.campaign.width} height={storefrontBrand.assets.campaign.height} unoptimized loading="eager" fetchPriority="high" onError={() => setFailed(true)}/>
  </picture>;
}

export function StoreConceptMedia() {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={styles.storeFallback}>Imagem indisponível.</div>;
  return <Image src={storefrontBrand.assets.storefront.illustration} alt={storefrontBrand.assets.storefront.alt} width={storefrontBrand.assets.storefront.width} height={storefrontBrand.assets.storefront.height} unoptimized loading="lazy" onError={() => setFailed(true)}/>;
}
