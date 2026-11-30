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
      {kitchen && (
        <div className="strip">
          <div className="wrap row">
            {kitchen.open ? (
              <>
                <b>Kitchen live</b>
                <span>{kitchen.queue} orders in the queue</span>
                {kitchen.avgPrepMin &&
                  <span>~{kitchen.avgPrepMin} min per dish</span>}
                <span>New orders ready in ~{kitchen.waitMin} min</span>
              </>
            ) : <b>We're not taking orders right now.</b>}
          </div>
        </div>
      )}
      <main className="wrap stack">
        <h1 className="hero-title">kuch naya hojaye?</h1>
        {menu.error && <p className="error">{menu.error.message}</p>}
        <div className="row top">
          {promo && (
            <section className="card promo grow">
              <span className="tag tag-red">Today's special</span>
              <h2>{promo.name}</h2>
              <p className="price big">{money(promo.finalPrice ?? 0)}</p>
              <Link to="/menu" className="btn btn-primary">Order now</Link>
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
            <Link to="/menu">Full menu →</Link>
          </div>
          <div className="grid">
            {best.map((i) => <DishCard key={i.id} item={i} />)}
          </div>
        </section>
      </main>
    </>
  );
}
