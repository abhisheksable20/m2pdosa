import {Link} from "react-router-dom";
import {api, hasAccount, loadMenu, money, useLoad} from "../api";
import DishCard from "../components/DishCard";

export default function Home() {
  const menu = useLoad(loadMenu);
  const kitchen = useLoad(() => api("/kitchen")).data;
  const me = useLoad(() => hasAccount() ? api("/me") : Promise.resolve(null))
    .data;

  const items = menu.data?.items || [];
  const byId = new Map(items.map((i) => [i.id, i]));
  const promo = byId.get(menu.data?.promotedId);
  const best = (menu.data?.bestIds || []).map((id) => byId.get(id))
    .filter(Boolean);

  return (
    <>
      <main className="wrap stack">
        <div className="title-row">
          <h1 className="hero-title">kuch naya hojaye?</h1>
          {kitchen && (
            <span className={`live ${kitchen.open ? "" : "closed"}`} role="status">
              {kitchen.open ? "Live" : "Closed"}
            </span>
          )}
        </div>
        {menu.error && <p className="error">{menu.error.message}</p>}
        <div className="row top">
          {promo && (
            <section className={`card promo grow ${promo.img ? "has-img" : ""}`}
              style={promo.img ? {"--img": `url("${promo.img}")`} : undefined}>
              <span className="tag tag-red">Today's special</span>
              <h2>{promo.name}</h2>
              <div className="promo-foot">
                <p className="price big">{money(promo.finalPrice ?? 0)}</p>
                <Link to="/menu" className="btn btn-primary">Order now</Link>
              </div>
            </section>
          )}
          {me?.paidCount > 0 && (
            <section className="card dark">
              <span>Welcome back</span>
              <p className="big">{money(me.spent)}</p>
              <span>spent across {me.paidCount} orders</span>
              <Link to="/my-orders">See my orders →</Link>
            </section>
          )}
        </div>
        <section className="stack">
          <div className="row between">
            <h2>Our best sellers</h2>
            <Link to="/menu" className="see-all">
              See all
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor"
                strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </Link>
          </div>
          <div className="grid">
            {best.map((i) => <DishCard key={i.id} item={i} />)}
          </div>
        </section>
      </main>
    </>
  );
}
