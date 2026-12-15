'use client';

import { Icon } from '../../ui/brand';
import { useShopState } from '../../ui/shop-state';
import { storefrontBrand } from '../../config/storefront-brand';
import styles from './catalog.module.css';

export function FavoriteButton({ productId, productName, className, onRemove }: { productId: string; productName: string; className?: string; onRemove?: (trigger: HTMLButtonElement) => void }) {
  const { favorites, toggleFavorite } = useShopState();
  const active = favorites.includes(productId);
  return <button type="button" className={className ?? styles.heart} aria-pressed={active} aria-label={active ? storefrontBrand.copy.favoriteRemoveLabel(productName) : storefrontBrand.copy.favoriteAddLabel(productName)} onClick={event => {
    const trigger = event.currentTarget;
    toggleFavorite(productId, !active, active ? () => onRemove?.(trigger) : undefined);
  }}><Icon name="heart"/></button>;
}
