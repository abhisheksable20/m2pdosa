import {useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {api, loadMe, loadMenu, money, useLoad} from "../api";
import {cartKey, useCart, useDish} from "../cart";
import DishSheet from "../components/DishSheet";
import {prepText} from "../components/DishRow";
import {Arrow, Clock, Plate, Plus, Repeat, Sparkle} from "../components/icons";
import Stepper from "../components/Stepper";
import {PAID, STATUS, itemsText} from "../orderStatus";
import {Skeleton} from "../components/Skeleton";

const STEPS = [
  ["Pick your dosas", "Add to the basket and send your order."],
  ["Kitchen says yes", "We accept it, then you pay by UPI or cash."],
  ["Hot off the tawa", "Watch your token move up until it's ready."],
];

// One best seller, drawn as a numbered stop on the Mumbai → Pune line.
// onChoose: asks Regular or Jain for dishes that can be either.
function Stop({item, n, onChoose}) {
  const {ask, blocked, qty, change} = useDish(item);
  return (
    <li className="stop">
      <span className="stop-no">{String(n).padStart(2, "0")}</span>
      <article className="stop-card">
        {item.img
          ? <img className="stop-photo" src={item.img} alt="" loading="lazy" />
          : <span className="stop-photo"><Plate /></span>}
        <div className="stop-text">
          <h3>{item.name}</h3>
          <span className="prep"><Clock size={14} />{prepText(item)}</span>
          <b className="price">{money(item.finalPrice)}</b>
        </div>
        {!item.available ? <span className="muted small">Sold out</span>
          : blocked ? <span className="muted small">Not Jain</span>
          : ask ? (
            <button className={`add-round ${qty ? "in" : ""}`} aria-haspopup="dialog"
              aria-label={`Add ${item.name}, regular or Jain`} onClick={onChoose}>
              {qty || <Plus />}
            </button>
          ) : qty ? (
            <Stepper name={item.name} qty={qty} onChange={change} />
          ) : (
            <button className="add-round" aria-label={`Add ${item.name}`}
              onClick={() => change(1)}><Plus /></button>
          )}
      </article>
    </li>
  );
}

const Station = ({children}) => (
  <div className="station"><span className="station-dot" />{children}</div>
);

// For returning customers: a live order to track, or their last meal to repeat,
// listed like a receipt.
const SHOW = 3; // dishes listed before "+ N more"

function Welcome({me, onAgain, photos}) {
  const live = me.orders.find((o) => o.active);
  const last = me.orders.find((o) => !o.active && PAID.includes(o.status));
  const name = me.orders[0].name;
  const more = last ? last.items.length - SHOW : 0;
  return (
    <section className="welcome" aria-label="Welcome back">
      <div className="welcome-head">
        <span className="avatar" aria-hidden="true">{name[0].toUpperCase()}</span>
        <p><small>Welcome back</small><b>{name}</b></p>
        <Link to="/my-orders" className="see-all">My orders <Arrow /></Link>
      </div>
      {live ? (
        <Link to={`/order/${live.id}`} className="welcome-box live-box">
          <small><span className="live-dot" />Token #{live.token} · {STATUS[live.status][0]}</small>
          <span>{itemsText(live.items)}</span>
          <b>Track your order <Arrow /></b>
        </Link>
      ) : last && <>
        <div className="last-order">
          <div className="last-head">
            <h3>Your last order</h3>
            <span>{new Date(last.createdAt).toLocaleDateString("en-IN", {day: "numeric", month: "short"})}</span>
          </div>
          <ul>
            {last.items.slice(0, SHOW).map((l) => (
              <li key={cartKey(l.id, l.jain)}>
                <span className="last-pic">
                  {photos.get(l.id) ? <img src={photos.get(l.id)} alt="" loading="lazy" /> : <Plate size={34} />}
                </span>
                <span className="last-name">{l.name}{l.jain && <small>Jain</small>}</span>
                <span className="last-qty">×{l.qty}</span>
              </li>
            ))}
            {more > 0 && <li className="last-more">+ {more} more dish{more > 1 ? "es" : ""}</li>}
          </ul>
        </div>
        <div className="last-pay">
          <p><small>Total</small><b>{money(last.total)}</b></p>
          <button className="btn btn-plum again-btn" onClick={() => onAgain(last.items)}>
            <Repeat /> Order again
          </button>
        </div>
      </>}
    </section>
  );
}

export default function Home() {
  const navigate = useNavigate();
  const {cart, change, jainMode} = useCart();
  const [choose, setChoose] = useState(null); // {item, then}
  const menu = useLoad(loadMenu);
  const kitchen = useLoad(() => api("/kitchen")).data;
  const me = useLoad(loadMe).data;

  const items = menu.data?.items || [];
  const byId = new Map(items.map((i) => [i.id, i]));
  const promo = byId.get(menu.data?.promotedId);
  const best = (menu.data?.bestIds || []).map((id) => byId.get(id))
    .filter(Boolean);
  // One tile per category: dish count, starting price and a photo, preferring
  // a best seller's photo so the tile shows what people actually order.
  const bestRank = new Map(best.map((b, n) => [b.id, n]));
  const sections = new Map();
  for (const i of items) {
    const s = sections.get(i.category) || {count: 0, from: Infinity, img: "", rank: Infinity};
    s.count += 1;
    if (typeof i.finalPrice === "number") s.from = Math.min(s.from, i.finalPrice);
    const rank = bestRank.get(i.id) ?? best.length;
    if (i.img && (!s.img || rank < s.rank)) Object.assign(s, {img: i.img, rank});
    sections.set(i.category, s);
  }

  const orderAgain = (items) => {
    for (const l of items) change(cartKey(l.id, l.jain), l.qty);
    navigate("/checkout");
  };
  const orderPromo = () => {
    const toCheckout = () => navigate("/checkout");
    if (promo.jain && !jainMode) return setChoose({item: promo, then: toCheckout});
    const key = cartKey(promo.id, jainMode);
    if (!cart[key]) change(key, 1);
    toCheckout();
  };

  return (
    <main className="wrap home">
      <div className="title-row">
        <h1 className="hero-title">Kuch Naya Hojaye?</h1>
        {kitchen && (
          <span className={`live ${kitchen.open ? "" : "closed"}`} role="status">
            {kitchen.open ? "Live" : "Closed"}
          </span>
        )}
      </div>
      {menu.error && <p className="error">{menu.error.message}</p>}
      {!menu.data && !menu.error && <Skeleton hero rows={3} />}

      <div className="home-top">
        {promo && (
          <section className="special" aria-label="Today's special"
            style={promo.img ? {"--img": `url("${promo.img}")`} : undefined}>
            {!promo.img && <span className="special-art"><Plate size={220} /></span>}
            <div className="special-body">
              <span className="tag">Today's special</span>
              <h2>{promo.name}</h2>
              <span className="prep"><Clock />{prepText(promo)} · {promo.category}</span>
              <div className="special-foot">
                <b className="special-price">{money(promo.finalPrice ?? 0)}</b>
                {promo.available && (!jainMode || promo.jain) && (
                  <button className="btn btn-primary" onClick={orderPromo}>Order now</button>
                )}
              </div>
            </div>
          </section>
        )}
        {me?.orders.length > 0 && <Welcome me={me} onAgain={orderAgain}
          photos={new Map(items.map((i) => [i.id, i.img]))} />}
      </div>

      <Link to="/feed-me" className="feed-banner">
        <span className="feed-icon"><Sparkle /></span>
        <span className="grow"><b>Can't decide? Let us feed you</b>
          <small>Tell us your budget and how many of you. We'll fill the basket.</small></span>
        <Arrow />
      </Link>

      <div className="home-grid">
        {best.length > 0 && (
          <section className="route-section" aria-labelledby="route-h">
            <span className="eyebrow">Our best sellers</span>
            <div className="row between">
              <h2 id="route-h">Mumbai to Pune<br />in {best.length} stops</h2>
              <Link to="/menu" className="see-all">See all <Arrow /></Link>
            </div>
            <div className="route">
              <span className="track" aria-hidden="true" />
              <span className="train" aria-hidden="true">
                <svg width="33" height="72" viewBox="0 0 33 72">
                  <rect x="4" y="1" width="25" height="28" rx="5" fill="#FCB80D" stroke="#241A28" strokeWidth="2" />
                  <rect x="9" y="6" width="15" height="6" rx="2" fill="#FFF5DA" stroke="#241A28" strokeWidth="1.5" />
                  <rect x="9" y="17" width="15" height="6" rx="2" fill="#FFF5DA" stroke="#241A28" strokeWidth="1.5" />
                  <path d="M16.5 29v5" stroke="#241A28" strokeWidth="3" />
                  <path d="M3 34h27v24a11 11 0 0 1-11 11h-5A11 11 0 0 1 3 58z" fill="#5F2E70" stroke="#241A28" strokeWidth="2" />
                  <rect x="8" y="39" width="17" height="9" rx="2" fill="#FCB80D" />
                  <circle cx="16.5" cy="62" r="3.5" fill="#FFF5DA" stroke="#241A28" strokeWidth="1.5" />
                </svg>
              </span>
              <Station>Mumbai</Station>
              <ol className="stops">
                {best.map((i, n) => <Stop key={i.id} item={i} n={n + 1}
                  onChoose={() => setChoose({item: i})} />)}
              </ol>
              <Station>Pune · you've arrived</Station>
            </div>
          </section>
        )}

        <div className="home-side">
          {sections.size > 0 && (
            <section className="stack-sm" aria-labelledby="cat-h">
              <h2 id="cat-h">Pick your craving</h2>
              <div className="cravings">
                {[...sections].map(([name, {count, from, img}]) => (
                  <Link key={name} to={`/menu?cat=${encodeURIComponent(name)}`}
                    aria-label={`${name}, ${count} dishes`}>
                    <b>{count}</b>
                    <span className="craving-name">{name}</span>
                    {from < Infinity && <span className="craving-from">from {money(from)}</span>}
                    <span className="craving-go" aria-hidden="true"><Arrow /></span>
                    {img ? <img src={img} alt="" loading="lazy" /> :
                      <span className="craving-plate" aria-hidden="true" />}
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="how" aria-labelledby="how-h">
            <h2 id="how-h">No sign-up. No app.</h2>
            <ol>
              {STEPS.map(([title, text], n) => (
                <li key={title}><span>{n + 1}</span><p><b>{title}</b><br />{text}</p></li>
              ))}
            </ol>
          </section>
        </div>
      </div>
      {choose && (
        <DishSheet item={choose.item} quick onAdd={choose.then}
          onClose={() => setChoose(null)} />
      )}
    </main>
  );
}
