"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toastInfo } from "@/lib/swal";

const WishlistContext = createContext(null);

const WISHLIST_KEY = "ph_wishlist";
const COMPARE_KEY = "ph_compare";
export const COMPARE_LIMIT = 4;

const readList = (key) => {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    return Array.isArray(parsed) ? parsed.filter(Boolean) : [];
  } catch {
    return [];
  }
};

// A product arrives in two shapes: a listing row (product_id, product_name,
// selling_price) and a detail object (id, name, inventory[]). This makes one
// small record both shapes can share, so a saved item never depends on which
// page added it.
export const toShopItem = (product) => {
  if (!product) return null;

  const inv = Array.isArray(product.inventory) ? product.inventory[0] || {} : {};
  const id = product.id ?? product.product_id;
  const name = product.name ?? product.product_name;

  if (id === undefined || id === null || !name) return null;

  const price = product.selling_price ?? inv.selling_price ?? null;

  return {
    id: String(id),
    name,
    brand: product.brand_name || "",
    category: product.category_name || "",
    price: price === null || price === undefined ? null : Number(price),
    image:
      product.display_image_url ||
      inv.images?.[0]?.image_url ||
      product.inventory?.[0]?.images?.[0]?.image_url ||
      null,
    inventoryId: product.inventory_id ?? inv.id ?? null,
    minAge: product.minimum_age_range ?? null,
    maxAge: product.maximum_age_range ?? null,
    href: `/productDetails/${encodeURIComponent(name)}`,
  };
};

export const WishlistProvider = ({ children }) => {
  const [wishlist, setWishlist] = useState([]);
  const [compare, setCompare] = useState([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setWishlist(readList(WISHLIST_KEY));
    setCompare(readList(COMPARE_KEY));
    setReady(true);
  }, []);

  // Only write after the first read, otherwise an empty first render would
  // erase what the visitor saved last time.
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      // Storage can be full or blocked; the UI still works for this visit.
    }
  }, [wishlist, ready]);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(COMPARE_KEY, JSON.stringify(compare));
    } catch {
      // Ignore a blocked storage write.
    }
  }, [compare, ready]);

  // A page can pass a raw product or an item already saved by this provider.
  const normalizeItem = (product) =>
    product?.href && product?.name ? product : toShopItem(product);

  const isWishlisted = useCallback(
    (id) => wishlist.some((item) => item.id === String(id)),
    [wishlist],
  );

  const toggleWishlist = useCallback((product) => {
    const item = normalizeItem(product);
    if (!item) return false;

    let added = false;
    setWishlist((current) => {
      const exists = current.some((saved) => saved.id === item.id);
      if (exists) return current.filter((saved) => saved.id !== item.id);
      added = true;
      return [item, ...current];
    });
    return added;
  }, []);

  const removeWishlist = useCallback((id) => {
    setWishlist((current) => current.filter((item) => item.id !== String(id)));
  }, []);

  const isComparing = useCallback(
    (id) => compare.some((item) => item.id === String(id)),
    [compare],
  );

  const toggleCompare = useCallback((product) => {
    const item = normalizeItem(product);
    if (!item) return false;

    let added = false;
    let full = false;

    setCompare((current) => {
      const exists = current.some((saved) => saved.id === item.id);
      if (exists) return current.filter((saved) => saved.id !== item.id);
      if (current.length >= COMPARE_LIMIT) {
        full = true;
        return current;
      }
      added = true;
      return [...current, item];
    });

    if (full) {
      toastInfo(`You can compare up to ${COMPARE_LIMIT} products`);
      return false;
    }
    return added;
  }, []);

  const removeCompare = useCallback((id) => {
    setCompare((current) => current.filter((item) => item.id !== String(id)));
  }, []);

  const clearCompare = useCallback(() => setCompare([]), []);
  const clearWishlist = useCallback(() => setWishlist([]), []);

  const value = useMemo(
    () => ({
      wishlist,
      compare,
      wishlistCount: wishlist.length,
      compareCount: compare.length,
      isWishlisted,
      toggleWishlist,
      removeWishlist,
      clearWishlist,
      isComparing,
      toggleCompare,
      removeCompare,
      clearCompare,
    }),
    [
      wishlist,
      compare,
      isWishlisted,
      toggleWishlist,
      removeWishlist,
      clearWishlist,
      isComparing,
      toggleCompare,
      removeCompare,
      clearCompare,
    ],
  );

  return (
    <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
  );
};

export const useWishlist = () => {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error("useWishlist must be used within a WishlistProvider");
  }
  return ctx;
};
