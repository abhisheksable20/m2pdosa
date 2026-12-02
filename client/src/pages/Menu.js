import {useEffect, useMemo, useRef, useState} from "react";
import {Link, useSearchParams} from "react-router-dom";
import {api, hasAccount, loadMenu, money, useLoad} from "../api";
import {cartLines, useCart} from "../cart";
import DishRow from "../components/DishRow";
import DishSheet from "../components/DishSheet";
import {Arrow, Sparkle} from "../components/icons";
import {Skeleton} from "../components/Skeleton";

const BEST = "Best sellers";
const sectionId = (name) => `s-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

export default function Menu() {
  const {data, error} = useLoad(loadMenu);
  const kitchen = useLoad(() => api("/kitchen")).data;
  const mine = useLoad(() => hasAccount() ? api("/me") : Promise.resolve(null)).data;
  const {cart} = useCart();
  const [params] = useSearchParams();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState("");
  const [open, setOpen] = useState(null);
  const chips = useRef(null);

  const items = useMemo(() => data?.items || [], [data]);
  const best = useMemo(() => new Set(data?.bestIds), [data]);
  // Best sellers first, then every section in menu order.
  const sections = useMemo(() => {
    const map = new Map([[BEST, items.filter((i) => best.has(i.id))]]);
    for (const i of items) map.set(i.category, [...(map.get(i.category) || []), i]);
    return [...map].filter(([, list]) => list.length);
  }, [items, best]);

  const q = query.trim().toLowerCase();
  const found = q && items.filter((i) => i.name.toLowerCase().includes(q));
  const {lines, total} = cartLines(cart, items);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const cookMin = lines.reduce((n, l) => n + l.qty * l.prepMin, 0);

  // Highlight the chip of the section being read; open on ?cat= if given.
  useEffect(() => {
    if (!sections.length || q) return undefined;
    const target = params.get("cat");
    if (target) document.getElementById(sectionId(target))?.scrollIntoView();
    const obs = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
    }, {rootMargin: "-80px 0px -75% 0px"});
    document.querySelectorAll(".menu-section").forEach((s) => obs.observe(s));
    return () => obs.disconnect();
  }, [sections, q, params]);

  useEffect(() => {
    chips.current?.querySelector("[aria-current]")
      ?.scrollIntoView({block: "nearest", inline: "center"});
  }, [active]);

  const row = (i, inBest) => (
    <DishRow key={i.id} item={i} best={!inBest && best.has(i.id)}
      onOpen={() => setOpen(i)} />
  );

  return (
    <main className="wrap menu-page">
      <div className="menu-head">
        <h1>Menu</h1>
        <span className="muted small row-tight">{data && `${items.length} dishes`}
          <span className="veg" role="img" aria-label="Pure veg" title="Pure veg" /></span>
      </div>
      <input type="search" className="search" placeholder="Search dosa, frankie, uttapam…"
        aria-label="Search the menu" value={query} onChange={(e) => setQuery(e.target.value)} />

      <Link to="/feed-me" className="feed-link"><Sparkle size={18} /> Can't decide? Feed me</Link>
      {!q && (
        <nav className="chips menu-chips" aria-label="Sections" ref={chips}>
          {sections.map(([name, list]) => (
            <a key={name} href={`#${sectionId(name)}`}
              aria-current={active === sectionId(name) ? "true" : undefined}>
              {name}{name !== BEST && <span>{list.length}</span>}
            </a>
          ))}
        </nav>
      )}
      {error && <p className="error">{error.message}</p>}
      {!data && !error && <Skeleton rows={6} />}

      {q ? (
        <section className="menu-section" aria-label="Search results">
          <p className="muted">{found.length ? `${found.length} found` : `No dishes match “${query}”.`}</p>
          {found.map((i) => row(i))}
        </section>
      ) : sections.map(([name, list]) => (
        <section key={name} id={sectionId(name)} className="menu-section"
          aria-labelledby={`${sectionId(name)}-h`}>
          <div className="section-head">
            <h2 id={`${sectionId(name)}-h`}>{name}</h2>
            <span className="muted small">{list.length} dishes</span>
          </div>
          {list.map((i) => row(i, name === BEST))}
        </section>
      ))}

      {count > 0 && (
        <Link to="/checkout" className="basket-bar">
          <span>
            <b>{count} item{count > 1 ? "s" : ""} · {money(total)}</b>
            {kitchen && <small>Ready in about {kitchen.waitMin + Math.ceil(cookMin / kitchen.tawas)} min</small>}
          </span>
          <span className="basket-go">View basket <Arrow /></span>
        </Link>
      )}
      {open && (
        <DishSheet item={open} best={best.has(open.id)}
          myStars={mine?.ratings?.[open.id]} onClose={() => setOpen(null)} />
      )}
    </main>
  );
}
