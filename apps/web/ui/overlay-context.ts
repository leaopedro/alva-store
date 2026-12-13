import { createContext, useContext } from 'react';

export type OverlayKind = 'menu' | 'product' | null;
export type OverlayContextValue = { activeOverlay: OverlayKind; openProduct: (slug: string) => void; toggleMenu: () => void; closeMenu: () => void };
export const OverlayContext = createContext<OverlayContextValue | null>(null);

export function useOverlayManager() {
  return useContext(OverlayContext) ?? { activeOverlay: null, openProduct: () => {}, toggleMenu: () => {}, closeMenu: () => {} };
}
