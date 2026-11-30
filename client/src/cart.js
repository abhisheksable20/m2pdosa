import {createContext, useCallback, useContext, useEffect, useMemo, useState}
  from "react";
import {store} from "./api";

const CartContext = createContext(null);

const readCart = () => {
  try {
    return JSON.parse(store.get("cart")) || {};
  } catch {
    return {};
  }
};

// Cart is {dishId: qty}, kept in the browser until the order is placed.
export function CartProvider({children}) {
  const [cart, setCart] = useState(readCart);

  useEffect(() => store.set("cart", JSON.stringify(cart)), [cart]);

  const change = useCallback((id, by) => setCart((c) => {
    const next = {...c};
    const qty = (c[id] || 0) + by;
    if (qty > 0) next[id] = Math.min(qty, 20);
    else delete next[id];
    return next;
  }), []);
  const clear = useCallback(() => setCart({}), []);

  const value = useMemo(() => ({
    cart, change, clear,
    count: Object.values(cart).reduce((a, b) => a + b, 0),
  }), [cart, change, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);

// Cart lines joined with menu data; unknown or sold-out dishes are skipped.
export function cartLines(cart, items) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const lines = Object.entries(cart)
    .map(([id, qty]) => ({...byId.get(id), qty}))
    .filter((l) => l.available);
  return {lines, total: lines.reduce((n, l) => n + l.qty * l.finalPrice, 0)};
}
