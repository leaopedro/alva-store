'use client';

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Product } from '@alva/contracts';

type BagLine = { productId: string; productName: string; variantId: string; option: string; priceMinor: number; quantity: number };
type ShopState = {
  favorites: string[];
  bag: BagLine[];
  toggleFavorite: (productId: string) => void;
  addToBag: (product: Product, variantId: string) => void;
  setQuantity: (productId: string, variantId: string, quantity: number) => void;
};
const ShopStateContext = createContext<ShopState | null>(null);
const FAVORITES_KEY = 'alva-demo-favorites-v1';
const BAG_KEY = 'alva-demo-bag-v1';

export function ShopStateProvider({ children }: { children: ReactNode }) {
  const [favorites, setFavorites] = useState<string[]>([]);
  const [bag, setBag] = useState<BagLine[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const savedFavorites: unknown = JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]');
      if (Array.isArray(savedFavorites)) setFavorites(savedFavorites.filter((id): id is string => typeof id === 'string'));
    } catch { /* Recover this key without affecting the separate bag. */ }
    try {
      const savedBag: unknown = JSON.parse(localStorage.getItem(BAG_KEY) ?? '[]');
      if (Array.isArray(savedBag)) setBag(savedBag.filter((line): line is BagLine => !!line && typeof line === 'object' && typeof line.productId === 'string' && typeof line.variantId === 'string' && typeof line.productName === 'string' && typeof line.option === 'string' && Number.isSafeInteger(line.priceMinor) && line.priceMinor >= 0 && Number.isSafeInteger(line.quantity) && line.quantity > 0));
    } catch { /* Recover this key without affecting saved favorites. */ }
    setReady(true);
  }, []);
  useEffect(() => { if (ready) try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites)); } catch { /* Keep the current in-memory state. */ } }, [favorites, ready]);
  useEffect(() => { if (ready) try { localStorage.setItem(BAG_KEY, JSON.stringify(bag)); } catch { /* Keep the current in-memory state. */ } }, [bag, ready]);
  const value = useMemo<ShopState>(() => ({
    favorites,
    bag,
    toggleFavorite: productId => setFavorites(current => current.includes(productId) ? current.filter(id => id !== productId) : [...current, productId]),
    addToBag: (product, variantId) => {
      const variant = product.variants.find(item => item.id === variantId && item.availability === 'available');
      if (!variant) return;
      const option = variant.options.map(item => item.value).join(' · ') || 'Único';
      setBag(current => {
        const existing = current.find(line => line.productId === product.id && line.variantId === variant.id);
        if (existing) return current.map(line => line === existing ? { ...line, quantity: line.quantity + 1 } : line);
        return [...current, { productId: product.id, productName: product.name, variantId: variant.id, option, priceMinor: variant.price.minor, quantity: 1 }];
      });
    },
    setQuantity: (productId, variantId, quantity) => setBag(current => quantity <= 0 ? current.filter(line => line.productId !== productId || line.variantId !== variantId) : current.map(line => line.productId === productId && line.variantId === variantId ? { ...line, quantity } : line)),
  }), [favorites, bag]);
  return <ShopStateContext.Provider value={value}>{children}</ShopStateContext.Provider>;
}

export function useShopState() {
  const value = useContext(ShopStateContext);
  if (!value) throw new Error('ShopStateProvider is missing');
  return value;
}
