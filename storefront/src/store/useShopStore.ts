"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  CartInputItem,
  DEFAULT_CAMPAIGN_CONFIG,
  StoreProduct,
  calculateCartPricing,
} from "@/lib/campaign-engine";
import { trackModaskopEvent } from "@/lib/analytics";

export interface StoredCartItem {
  variantId: string;
  productId: string;
  size: string;
  color: string;
  quantity: number;
}

interface ShopState {
  cart: StoredCartItem[];
  selectedSizes: string[];
  selectedCategory: string;
  sortBy:
    | "recommended"
    | "highest-discount"
    | "lowest-price"
    | "highest-price"
    | "last-pieces"
    | "newest"
    | "bestsellers";
  searchQuery: string;
  favorites: string[];
  cartDrawerOpen: boolean;
  checkoutOpen: boolean;
  quickViewProductId: string | null;
  quickViewReturnToCart: boolean;
  quickViewEditingVariantId: string | null;
  showUnlockCelebration: boolean;
  lastOrderNumber: string | null;

  // Actions
  addToCart: (product: StoreProduct, variantId: string, allProducts: StoreProduct[]) => {
    ok: boolean;
    error?: string;
    unlockedNow?: boolean;
  };
  replaceCartItem: (
    oldVariantId: string,
    newProduct: StoreProduct,
    newVariantId: string,
    allProducts: StoreProduct[]
  ) => {
    ok: boolean;
    error?: string;
    unchanged?: boolean;
  };
  updateQuantity: (variantId: string, delta: number, allProducts: StoreProduct[]) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
  toggleSize: (size: string) => void;
  clearSizes: () => void;
  setCategory: (category: string) => void;
  setSortBy: (sort: ShopState["sortBy"]) => void;
  setSearchQuery: (q: string) => void;
  toggleFavorite: (productId: string) => void;
  setCartDrawerOpen: (open: boolean) => void;
  setCheckoutOpen: (open: boolean) => void;
  setQuickViewProductId: (
    id: string | null,
    returnToCart?: boolean,
    editingVariantId?: string | null
  ) => void;
  dismissUnlockCelebration: () => void;
  setLastOrderNumber: (orderNo: string | null) => void;
}

export function hydrateCartItems(
  stored: StoredCartItem[],
  allProducts: StoreProduct[]
): CartInputItem[] {
  const map = new Map(allProducts.map((p) => [p.id, p]));
  const result: CartInputItem[] = [];
  for (const s of stored) {
    const product = map.get(s.productId);
    if (!product || s.quantity <= 0) continue;
    const variant = product.variants.find((v) => v.id === s.variantId);
    if (!variant || variant.stock <= 0) continue;
    const clampedQty = Math.min(s.quantity, variant.stock);
    result.push({
      variantId: s.variantId,
      product,
      size: variant.size,
      color: variant.color,
      quantity: clampedQty,
    });
  }
  return result;
}

export const useShopStore = create<ShopState>()(
  persist(
    (set, get) => ({
      cart: [],
      selectedSizes: [],
      selectedCategory: "all",
      sortBy: "recommended",
      searchQuery: "",
      favorites: [],
      cartDrawerOpen: false,
      checkoutOpen: false,
      quickViewProductId: null,
      quickViewReturnToCart: false,
      quickViewEditingVariantId: null,
      showUnlockCelebration: false,
      lastOrderNumber: null,

      addToCart: (product, variantId, allProducts) => {
        const variant = product.variants.find((v) => v.id === variantId);
        if (!variant || variant.stock <= 0) {
          return { ok: false, error: "Seçilen beden stokta tükendi." };
        }
        const prevCart = get().cart;
        const existing = prevCart.find((c) => c.variantId === variantId);
        const currentQty = existing ? existing.quantity : 0;
        if (currentQty >= variant.stock) {
          return { ok: false, error: `Bu bedende en fazla ${variant.stock} adet stok mevcut.` };
        }

        const beforePricing = calculateCartPricing(
          hydrateCartItems(prevCart, allProducts),
          DEFAULT_CAMPAIGN_CONFIG
        );

        const nextCart = existing
          ? prevCart.map((c) =>
              c.variantId === variantId ? { ...c, quantity: c.quantity + 1 } : c
            )
          : [
              ...prevCart,
              {
                variantId,
                productId: product.id,
                size: variant.size,
                color: variant.color,
                quantity: 1,
              },
            ];

        const afterPricing = calculateCartPricing(
          hydrateCartItems(nextCart, allProducts),
          DEFAULT_CAMPAIGN_CONFIG
        );
        const unlockedNow = !beforePricing.campaignActive && afterPricing.campaignActive;

        set({
          cart: nextCart,
          showUnlockCelebration: unlockedNow ? true : get().showUnlockCelebration,
        });

        trackModaskopEvent({
          eventName: "AddToCart",
          contentIds: [product.id],
          contentType: "product",
          valueKurus: product.regularPriceKurus,
          numItems: 1,
          size: variant.size,
          campaignStatus: afterPricing.campaignActive ? "unlocked" : "locked",
        });

        return { ok: true, unlockedNow };
      },

      replaceCartItem: (oldVariantId, newProduct, newVariantId, allProducts) => {
        if (oldVariantId === newVariantId) {
          return { ok: true, unchanged: true };
        }
        const newVariant = newProduct.variants.find((v) => v.id === newVariantId);
        if (!newVariant || newVariant.stock <= 0) {
          return { ok: false, error: "Seçilen beden stokta tükendi." };
        }
        const prevCart = get().cart;
        const oldIndex = prevCart.findIndex((c) => c.variantId === oldVariantId);
        if (oldIndex === -1) {
          const added = get().addToCart(newProduct, newVariantId, allProducts);
          return { ok: added.ok, error: added.error };
        }

        const oldItem = prevCart[oldIndex];
        const existingTarget = prevCart.find((c) => c.variantId === newVariantId);

        let nextCart: StoredCartItem[];
        if (existingTarget) {
          const mergedQty = Math.min(existingTarget.quantity + oldItem.quantity, newVariant.stock);
          nextCart = prevCart
            .filter((c) => c.variantId !== oldVariantId)
            .map((c) => (c.variantId === newVariantId ? { ...c, quantity: mergedQty } : c));
        } else {
          const clampedQty = Math.min(oldItem.quantity, newVariant.stock);
          nextCart = prevCart.map((c) =>
            c.variantId === oldVariantId
              ? {
                  variantId: newVariantId,
                  productId: newProduct.id,
                  size: newVariant.size,
                  color: newVariant.color,
                  quantity: clampedQty,
                }
              : c
          );
        }

        set({ cart: nextCart });
        return { ok: true };
      },

      updateQuantity: (variantId, delta, allProducts) => {
        const prevCart = get().cart;
        const existing = prevCart.find((c) => c.variantId === variantId);
        if (!existing) return;
        const product = allProducts.find((p) => p.id === existing.productId);
        const variant = product?.variants.find((v) => v.id === variantId);
        const maxStock = variant ? variant.stock : existing.quantity;
        const nextQty = existing.quantity + delta;

        if (nextQty <= 0) {
          set({ cart: prevCart.filter((c) => c.variantId !== variantId) });
          return;
        }
        const clamped = Math.min(nextQty, maxStock);
        set({
          cart: prevCart.map((c) =>
            c.variantId === variantId ? { ...c, quantity: clamped } : c
          ),
        });
      },

      removeItem: (variantId) => {
        set({ cart: get().cart.filter((c) => c.variantId !== variantId) });
      },

      clearCart: () => set({ cart: [] }),

      toggleSize: (size) => {
        const cur = get().selectedSizes;
        if (cur.includes(size)) {
          set({ selectedSizes: cur.filter((s) => s !== size) });
        } else {
          set({ selectedSizes: [...cur, size] });
        }
      },

      clearSizes: () => set({ selectedSizes: [] }),
      setCategory: (category) => set({ selectedCategory: category }),
      setSortBy: (sortBy) => set({ sortBy }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),

      toggleFavorite: (productId) => {
        const cur = get().favorites;
        set({
          favorites: cur.includes(productId)
            ? cur.filter((id) => id !== productId)
            : [...cur, productId],
        });
      },

      setCartDrawerOpen: (cartDrawerOpen) => set({ cartDrawerOpen }),
      setCheckoutOpen: (checkoutOpen) => set({ checkoutOpen }),
      setQuickViewProductId: (quickViewProductId, returnToCart, editingVariantId) =>
        set((state) => ({
          quickViewProductId,
          quickViewReturnToCart:
            quickViewProductId === null
              ? false
              : returnToCart !== undefined
                ? returnToCart
                : state.quickViewReturnToCart,
          quickViewEditingVariantId:
            quickViewProductId === null
              ? null
              : editingVariantId !== undefined
                ? editingVariantId
                : null,
        })),
      dismissUnlockCelebration: () => set({ showUnlockCelebration: false }),
      setLastOrderNumber: (lastOrderNumber) => set({ lastOrderNumber }),
    }),
    {
      name: "modaskop-shop-v1",
      partialize: (state) => ({
        cart: state.cart,
        selectedSizes: state.selectedSizes,
        favorites: state.favorites,
      }),
    }
  )
);
