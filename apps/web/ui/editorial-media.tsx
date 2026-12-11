'use client';

import Image from 'next/image';
import { useState } from 'react';
import styles from './home-sections.module.css';

export function CampaignMedia() {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <picture className={styles.heroMedia}>
    <source media="(max-width: 720px)" srcSet="/fixtures/campaign-768.webp"/>
    <Image src="/fixtures/campaign-1536.webp" alt="Imagem conceitual de campanha: modelo com biquíni floral diante do mar." width={1536} height={1024} unoptimized loading="eager" fetchPriority="high" onError={() => setFailed(true)}/>
  </picture>;
}

export function StoreConceptMedia() {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className={styles.storeFallback}>Imagem indisponível.</div>;
  return <Image src="/fixtures/store-concept.webp" alt="Ilustração conceitual de uma boutique litorânea com portas teal e plantas." width={627} height={627} unoptimized loading="lazy" onError={() => setFailed(true)}/>;
}
