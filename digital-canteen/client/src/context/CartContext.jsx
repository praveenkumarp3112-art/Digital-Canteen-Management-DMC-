import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const CART_KEY = 'dcms_cart';
const CartContext = createContext(null);

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadCart);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  }, [items]);

  const addItem = useCallback((menuItem, qty = 1) => {
    if (!menuItem.canOrder || menuItem.stockQty <= 0) {
      return { ok: false, message: `"${menuItem.name}" is currently out of stock.` };
    }

    let result = { ok: true, message: '' };
    setItems((prev) => {
      const existing = prev.find((i) => i.menuItemId === menuItem.id);
      const currentQty = existing ? existing.quantity : 0;
      const nextQty = currentQty + qty;

      if (nextQty > menuItem.stockQty) {
        result = {
          ok: false,
          message: `Only ${menuItem.stockQty} unit(s) of "${menuItem.name}" available.`,
        };
        return prev;
      }

      if (existing) {
        return prev.map((i) =>
          i.menuItemId === menuItem.id
            ? {
                ...i,
                name: menuItem.name,
                price: menuItem.price,
                isVeg: menuItem.isVeg,
                stockQty: menuItem.stockQty,
                quantity: nextQty,
              }
            : i
        );
      }

      return [
        ...prev,
        {
          menuItemId: menuItem.id,
          name: menuItem.name,
          categoryName: menuItem.categoryName,
          price: menuItem.price,
          isVeg: menuItem.isVeg,
          stockQty: menuItem.stockQty,
          quantity: qty,
        },
      ];
    });

    return result;
  }, []);

  const updateQuantity = useCallback((menuItemId, nextQty) => {
    if (nextQty <= 0) {
      setItems((prev) => prev.filter((i) => i.menuItemId !== menuItemId));
      return { ok: true };
    }

    let result = { ok: true, message: '' };
    setItems((prev) =>
      prev.map((item) => {
        if (item.menuItemId !== menuItemId) return item;
        if (nextQty > item.stockQty) {
          result = {
            ok: false,
            message: `Only ${item.stockQty} unit(s) of "${item.name}" in stock.`,
          };
          return item;
        }
        return { ...item, quantity: nextQty };
      })
    );
    return result;
  }, []);

  const removeItem = useCallback((menuItemId) => {
    setItems((prev) => prev.filter((i) => i.menuItemId !== menuItemId));
  }, []);

  const syncWithMenu = useCallback((freshMenuItems) => {
    const byId = new Map(freshMenuItems.map((m) => [m.id, m]));
    setItems((prev) =>
      prev.map((item) => {
        const fresh = byId.get(item.menuItemId);
        if (!fresh) return item;
        return {
          ...item,
          name: fresh.name,
          price: fresh.price,
          stockQty: fresh.stockQty,
          isAvailable: fresh.isAvailable,
        };
      })
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totals = useMemo(() => {
    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
    const subtotal = Number(
      items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0).toFixed(2)
    );
    return { itemCount, subtotal };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount: totals.itemCount,
        subtotal: totals.subtotal,
        addItem,
        updateQuantity,
        removeItem,
        syncWithMenu,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
