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

// A dish's cart key: its id, or "id:jain" for the Jain version.
const JAIN = ":jain";
export const cartKey = (id, jain) => jain ? id + JAIN : id;
const fromKey = (k) => k.endsWith(JAIN) ?
  {id: k.slice(0, -JAIN.length), jain: true} : {id: k, jain: false};

// Cart is {key: qty}, kept in the browser until the order is placed.
// jainMode: the customer wants everything Jain, so only Jain dishes show.
export function CartProvider({children}) {
  const [cart, setCart] = useState(readCart);
  const [jainMode, setJain] = useState(() => store.get("jain") === "1");

  useEffect(() => store.set("cart", JSON.stringify(cart)), [cart]);
  const setJainMode = useCallback((on) => {
    store.set("jain", on ? "1" : "");
    setJain(on);
  }, []);

  const change = useCallback((id, by) => setCart((c) => {
    const next = {...c};
    const qty = (c[id] || 0) + by;
    if (qty > 0) next[id] = Math.min(qty, 20);
    else delete next[id];
    return next;
  }), []);
  const clear = useCallback(() => setCart({}), []);

  const value = useMemo(() => ({
    cart, change, clear, jainMode, setJainMode,
    count: Object.values(cart).reduce((a, b) => a + b, 0),
  }), [cart, change, clear, jainMode, setJainMode]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);

// What a dish's Add button does. In Jain mode it adds the Jain version, and
// dishes that can't be Jain can't be added. Otherwise a dish that can be
// made either way asks which (ask), and qty counts both versions.
export function useDish(item) {
  const {cart, change, jainMode} = useCart();
  const ask = item.jain && !jainMode;
  const key = cartKey(item.id, jainMode && item.jain);
  return {
    ask,
    blocked: jainMode && !item.jain,
    qty: ask ? (cart[item.id] || 0) + (cart[cartKey(item.id, true)] || 0) :
      cart[key] || 0,
    change: (by) => change(key, by),
  };
}

// Cart lines joined with menu data. Sold-out or no-longer-Jain dishes go in
// `dropped` (unknown ones are just skipped) so the basket can say so.
export function cartLines(cart, items) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const all = Object.entries(cart).flatMap(([key, qty]) => {
    const {id, jain} = fromKey(key);
    const item = byId.get(id);
    return item ? [{...item, key, jain, qty}] : [];
  });
  const ok = (l) => l.available && (!l.jain || byId.get(l.id).jain);
  const lines = all.filter(ok);
  return {lines, dropped: all.filter((l) => !ok(l)),
    total: lines.reduce((n, l) => n + l.qty * l.finalPrice, 0)};
}

// Packaging for these lines if taken away: each dish's charge per one.
export const packingOf = (lines) => lines.reduce((n, l) => n + l.qty * (l.pack || 0), 0);

// Minutes until these lines would be ready: the paid queue, then their own
// cooking spread over the tawas. Null until the kitchen is known.
export const readyIn = (lines, kitchen) => {
  if (!kitchen) return kitchen;
  // Each dish goes on the tawa that is free first, as on the server.
  const free = kitchen.busy ? [...kitchen.busy] : Array(kitchen.tawas).fill(kitchen.waitMin);
  let done = 0;
  for (const l of lines) {
    for (let n = 0; n < l.qty; n++) {
      const k = free.indexOf(Math.min(...free));
      free[k] += l.prepMin;
      done = Math.max(done, free[k]);
    }
  }
  return Math.ceil(done);
};
