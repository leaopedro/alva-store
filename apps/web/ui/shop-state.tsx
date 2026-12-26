'use client';

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { CartClient, type BagSnapshot } from '../features/cart/cart-client';
import styles from './shop-state.module.css';

type FavoriteSnapshot = { ids: string[]; ready: boolean; persistent: boolean };
const FAVORITES_KEY = 'alva-demo-favorites-v1';
const FAVORITES_LOCK = 'alva-favorites';
const initialFavorites: FavoriteSnapshot = { ids: [], ready: false, persistent: true };

function readFavorites(): FavoriteSnapshot {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    let ids: unknown;
    try { ids = JSON.parse(raw ?? '[]'); } catch { ids = []; }
    return {
      ids: Array.isArray(ids) ? [...new Set(ids.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 160))] : [],
      ready: true,
      persistent: true,
    };
  } catch {
    return { ...initialFavorites, ready: true, persistent: false };
  }
}

type ShopState = {
  catalogPreview: boolean;
  shopifyTest: boolean;
  favorites: string[];
  favoritesReady: boolean;
  favoritesPersistent: boolean;
  toggleFavorite: (productId: string, desired: boolean, onRemoved?: () => void) => void;
  bag: BagSnapshot;
  cart: CartClient;
};
const ShopStateContext = createContext<ShopState | null>(null);

export function ShopStateProvider({ children, catalogPreview = false, shopifyTest = false }: { children: ReactNode; catalogPreview?: boolean; shopifyTest?: boolean }) {
  const [favorites, setFavorites] = useState(initialFavorites);
  const favoriteRef = useRef(initialFavorites);
  const [feedback, setFeedback] = useState<{ message: string }>();
  const [cart] = useState(() => new CartClient());
  const bag = useSyncExternalStore(cart.subscribe, cart.getSnapshot, cart.getServerSnapshot);

  useEffect(() => {
    if (!catalogPreview) return cart.connect();
  }, [cart, catalogPreview]);
  useEffect(() => {
    function sync() {
      const current = readFavorites();
      if (!current.persistent && favoriteRef.current.ready) return;
      favoriteRef.current = current;
      setFavorites(current);
    }
    function onStorage(event: StorageEvent) {
      if (event.key === FAVORITES_KEY || event.key === null) sync();
    }
    sync();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(undefined), 2600);
    return () => clearTimeout(timer);
  }, [feedback]);

  function toggleFavorite(productId: string, desired: boolean, onRemoved?: () => void) {
    const apply = (allowPersistence: boolean) => {
      const stored = readFavorites();
      const current = favoriteRef.current;
      const ids = current.ready && !current.persistent ? current.ids : stored.persistent ? stored.ids : current.ids;
      const exists = ids.includes(productId);
      const removing = !desired && exists;
      const next = desired ? exists ? ids : [...ids, productId] : removing ? ids.filter(id => id !== productId) : ids;
      let persistent = allowPersistence;
      if (allowPersistence) {
        try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(next)); } catch { persistent = false; }
      }
      const snapshot = { ids: next, ready: true, persistent };
      if (removing) onRemoved?.();
      favoriteRef.current = snapshot;
      setFavorites(snapshot);
      const message = desired ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.';
      const persistenceNotice = allowPersistence
        ? ' Os favoritos só ficam disponíveis enquanto esta página estiver aberta.'
        : ' Sem coordenação segura entre abas, os favoritos só ficam disponíveis enquanto esta página estiver aberta.';
      setFeedback({ message: persistent ? message : `${message}${persistenceNotice}` });
    };
    if (!navigator.locks) {
      apply(false);
      return;
    }
    void navigator.locks.request(FAVORITES_LOCK, () => apply(true)).catch(() => {
      setFeedback({ message: 'Não foi possível atualizar os favoritos. Tente novamente.' });
    });
  }

  return <ShopStateContext.Provider value={{
    catalogPreview,
    shopifyTest,
    favorites: favorites.ids, favoritesReady: favorites.ready, favoritesPersistent: favorites.persistent,
    toggleFavorite, bag, cart,
  }}>
    {children}
    <div role="status" className={feedback ? styles.feedback : 'sr-only'}>{feedback?.message}</div>
  </ShopStateContext.Provider>;
}

export function useShopState() {
  const value = useContext(ShopStateContext);
  if (!value) throw new Error('ShopStateProvider is missing');
  return value;
}
