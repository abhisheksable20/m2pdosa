import {useEffect, useState} from "react";
import {Link, useLocation, useNavigate, useParams} from "react-router-dom";
import {api, money} from "../api";
import KeyCard from "../components/KeyCard";
import {Star} from "../components/icons";

const STEPS = [
  ["pending", "Sent"], ["accepted", "Accepted"], ["preparing", "On the tawa"],
  ["ready", "Ready"], ["served", "Served"],
];
const POLL_MS = 10000;

// Five tappable stars; sending one rates the dish straight away.
function RateDish({line, stars, onRate}) {
  return (
    <div className="rate-row">
      <span className="grow">{line.name}</span>
      <span className="rate-stars" role="group" aria-label={`Rate ${line.name}`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} aria-label={`${n} star${n > 1 ? "s" : ""}`} aria-pressed={stars === n}
            className={n <= stars ? "on" : ""} onClick={() => onRate(n)}><Star size={24} /></button>
        ))}
      </span>
    </div>
  );
}

const message = (o) => ({
  pending: "Waiting for the kitchen to accept your order.",
  accepted: `Accepted! Please pay ${money(o.total)} ${o.pay === "upi" ?
    "by UPI" : "in cash"} at the counter.`,
  preparing: "Paid. Your food is on the tawa.",
  ready: o.mode === "dine" ? "Ready! It's on its way to your table." :
    "Ready! Please collect it from the counter.",
  served: "Served. Enjoy your meal!",
  rejected: "Sorry, the kitchen couldn't take this order.",
})[o.status];

export default function Order() {
  const {id} = useParams();
  const {state, pathname} = useLocation();
  const navigate = useNavigate();
  // Show the key once: keep it in memory, drop it from browser history.
  const [recoveryKey] = useState(state?.recoveryKey);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [rateMsg, setRateMsg] = useState("");

  useEffect(() => {
    if (state?.recoveryKey) navigate(pathname, {replace: true, state: null});
  }, [state, pathname, navigate]);

  useEffect(() => {
    let timer;
    const load = () => api(`/orders/${id}`).then((o) => {
      setOrder(o);
      if (o.active) timer = setTimeout(load, POLL_MS);
    }, (err) => setError(err.message));
    load();
    return () => clearTimeout(timer);
  }, [id]);

  if (error) {
    return (
      <main className="wrap stack">
        <p className="error">{error}</p>
        <Link to="/recover">Get my account back</Link>
      </main>
    );
  }
  if (!order) return <main className="wrap"><p>Loading…</p></main>;

  const step = STEPS.findIndex(([s]) => s === order.status);
  const rate = (dish, stars) => {
    setOrder((o) => ({...o, rated: {...o.rated, [dish]: stars}}));
    setRateMsg("");
    api(`/orders/${id}/rate`, {dish, stars}).catch((err) => setRateMsg(err.message));
  };
  return (
    <main className="wrap narrow stack">
      <section className="card center stack-sm">
        <span className="muted">Your token</span>
        <span className="token">{order.token}</span>
        {order.hungry && order.active && <span className="tag">⚡ Priority order</span>}
        <p><b>{message(order)}</b></p>
        <p className="muted small">This page updates on its own.</p>
      </section>

      {recoveryKey && (
        <KeyCard recoveryKey={recoveryKey}>
          <p>Your order is saved on this device, so there's no sign-up. If you
            change phones or clear your browser, this key is the only way to
            get your orders back.</p>
        </KeyCard>
      )}

      {order.active && (
        <div className="stats">
          <div className="card stat"><span>Orders before yours</span>
            <b>{order.ahead}</b></div>
          <div className="card stat"><span>Ready in about</span>
            <b>{order.waitMin} min</b></div>
        </div>
      )}

      {step >= 0 && (
        <ol className="steps card" aria-label="Order status">
          {STEPS.map(([s, label], i) => (
            <li key={s} className={i < step ? "done" : i === step ? "now" : ""}>
              {label}
            </li>
          ))}
        </ol>
      )}

      <section className="card stack-sm">
        <h2>Your order</h2>
        {order.items.map((l) => (
          <p key={l.id} className="row between">
            <span>{l.qty} × {l.name}</span><span>{money(l.qty * l.price)}</span>
          </p>
        ))}
        {order.hungry && (
          <p className="row between"><span>⚡ I'm Hungry (priority)</span>
            <span>{money(order.hungryFee)}</span></p>
        )}
        <p className="row between total">
          <span>Total · {order.pay === "upi" ? "UPI" : "Cash"}</span>
          <span>{money(order.total)}</span>
        </p>
      </section>
      {order.status === "served" && (
        <section className="card stack-sm" aria-labelledby="rate-h">
          <h2 id="rate-h">How was it?</h2>
          <p className="muted small">Tap the stars to rate each dish. You can change it later.</p>
          {order.items.map((l) => (
            <RateDish key={l.id} line={l} stars={order.rated?.[l.id] || 0}
              onRate={(n) => rate(l.id, n)} />
          ))}
          {rateMsg && <p className="error" role="alert">{rateMsg}</p>}
        </section>
      )}
      <Link to="/menu" className="btn btn-outline">Order something more</Link>
    </main>
  );
}
