import { createContext, useContext } from 'react';

export type OverlayKind = 'menu' | 'product' | 'bag' | null;
export type OverlayContextValue = { activeOverlay: OverlayKind; openProduct: (slug: string) => void; openBag: (trigger?: HTMLElement, confirmedAddition?: boolean) => void; toggleMenu: () => void; closeMenu: () => void };
export const OverlayContext = createContext<OverlayContextValue | null>(null);

export function useOverlayManager() {
  return useContext(OverlayContext) ?? { activeOverlay: null, openProduct: () => {}, openBag: () => {}, toggleMenu: () => {}, closeMenu: () => {} };
}
