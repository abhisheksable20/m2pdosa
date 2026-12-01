import {Link, useNavigate} from "react-router-dom";
import {api, hasAccount, loadMenu, money, useLoad} from "../api";
import {useCart} from "../cart";
import {Arrow, Clock, Plate, Plus} from "../components/icons";

const STEPS = [
  ["Pick your dosas", "Add to the basket and send your order."],
  ["Kitchen says yes", "We accept it, then you pay by UPI or cash."],
  ["Hot off the tawa", "Watch your token move up until it's ready."],
];

const prepText = (i) => `${i.prepMin} min${i.serves > 1 ? ` · serves ${i.serves}` : ""}`;

// One best seller, drawn as a numbered stop on the Mumbai → Pune line.
function Stop({item, n}) {
  const {cart, change} = useCart();
  const qty = cart[item.id] || 0;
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
          : qty ? (
            <span className="stepper">
              <button aria-label={`Remove one ${item.name}`}
                onClick={() => change(item.id, -1)}>−</button>
              <b>{qty}</b>
              <button aria-label={`Add one ${item.name}`}
                onClick={() => change(item.id, 1)}>+</button>
            </span>
          ) : (
            <button className="add-round" aria-label={`Add ${item.name}`}
              onClick={() => change(item.id, 1)}><Plus /></button>
          )}
      </article>
    </li>
  );
}

const Station = ({children}) => (
  <div className="station"><span className="station-dot" />{children}</div>
);

export default function Home() {
  const navigate = useNavigate();
  const {cart, change} = useCart();
  const menu = useLoad(loadMenu);
  const kitchen = useLoad(() => api("/kitchen")).data;
  const me = useLoad(() => hasAccount() ? api("/me") : Promise.resolve(null))
    .data;

  const items = menu.data?.items || [];
  const byId = new Map(items.map((i) => [i.id, i]));
  const promo = byId.get(menu.data?.promotedId);
  const best = (menu.data?.bestIds || []).map((id) => byId.get(id))
    .filter(Boolean);
  const sections = new Map();
  for (const i of items) sections.set(i.category, (sections.get(i.category) || 0) + 1);

  const orderPromo = () => {
    if (!cart[promo.id]) change(promo.id, 1);
    navigate("/checkout");
  };

  return (
    <main className="wrap home">
      <div className="title-row">
        <h1 className="hero-title">kuch naya hojaye?</h1>
        {kitchen && (
          <span className={`live ${kitchen.open ? "" : "closed"}`} role="status">
            {kitchen.open ? "Live" : "Closed"}
          </span>
        )}
      </div>
      {menu.error && <p className="error">{menu.error.message}</p>}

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
                {promo.available && (
                  <button className="btn btn-primary" onClick={orderPromo}>Order now</button>
                )}
              </div>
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
                {best.map((i, n) => <Stop key={i.id} item={i} n={n + 1} />)}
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
                {[...sections].map(([name, count]) => (
                  <Link key={name} to={`/menu?cat=${encodeURIComponent(name)}`}
                    aria-label={`${name}, ${count} dishes`}>
                    <b>{count}</b>{name}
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
    </main>
  );
}
