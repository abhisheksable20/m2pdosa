import {useMemo, useState} from "react";
import {Link, useSearchParams} from "react-router-dom";
import {loadMenu, money, useLoad} from "../api";
import {cartLines, useCart} from "../cart";
import DishCard from "../components/DishCard";

const BEST = "Best sellers";

export default function Menu() {
  const {data, error} = useLoad(loadMenu);
  const {cart, change} = useCart();
  const [params] = useSearchParams();
  const [cat, setCat] = useState(params.get("cat") || BEST);
  const [query, setQuery] = useState("");

  const items = useMemo(() => data?.items || [], [data]);
  const best = useMemo(() => new Set(data?.bestIds), [data]);
  const cats = useMemo(() => [BEST, ...new Set(items.map((i) => i.category))],
    [items]);

  const q = query.trim().toLowerCase();
  const shown = items.filter((i) => q ? i.name.toLowerCase().includes(q)
    : cat === BEST ? best.has(i.id) : i.category === cat);
  const {lines, total} = cartLines(cart, items);

  return (
    <main className="wrap split">
      <section className="stack grow-main">
        <h1>Menu</h1>
        <input type="search" className="search" placeholder="Search dosa, frankie, uttapam…"
          aria-label="Search the menu" value={query}
          onChange={(e) => setQuery(e.target.value)} />
        <nav className="chips" aria-label="Categories">
          {cats.map((c) => (
            <button key={c} aria-pressed={!q && c === cat}
              onClick={() => { setCat(c); setQuery(""); }}>{c}</button>
          ))}
        </nav>
        {error && <p className="error">{error.message}</p>}
        <div className="grid">
          {shown.map((i) => (
            <DishCard key={i.id} item={i} best={cat !== BEST && best.has(i.id)} />
          ))}
        </div>
        {data && !shown.length && <p className="muted">No dishes match “{query}”.</p>}
      </section>

      <aside className="card cart" id="cart" aria-label="Your order">
        <h2>Your order</h2>
        {!lines.length && <p className="muted">Nothing here yet. Tap Add + on any dish.</p>}
        {lines.map((l) => (
          <div key={l.id} className="line">
            <span className="grow">{l.name}<br />
              <small className="muted">{l.qty} × {money(l.finalPrice)}</small></span>
            <span className="stepper">
              <button aria-label={`Remove one ${l.name}`} onClick={() => change(l.id, -1)}>−</button>
              <b>{l.qty}</b>
              <button aria-label={`Add one ${l.name}`} onClick={() => change(l.id, 1)}>+</button>
            </span>
          </div>
        ))}
        <p className="row between total"><span>Total</span><span>{money(total)}</span></p>
        {lines.length > 0 && <Link to="/checkout" className="btn btn-primary block">Continue →</Link>}
        <p className="muted small center">No sign-up. Pay at the counter or by UPI.</p>
      </aside>
    </main>
  );
}
