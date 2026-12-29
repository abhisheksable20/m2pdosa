import {useEffect, useState} from "react";
import {Link, useLocation, useNavigate, useParams} from "react-router-dom";
import {api, forgetMe, money} from "../api";
import {cartKey, useCart} from "../cart";
import {JainTag} from "../components/Jain";
import KeyCard from "../components/KeyCard";
import {Arrow, Icon, P, Star} from "../components/icons";
import DishPic from "../components/DishPic";
import {PageSkeleton} from "../components/Skeleton";
import {SITE} from "../site";

const STATIONS = [
  ["pending", "Sent"], ["accepted", "Accepted"], ["preparing", "On the tawa"],
  ["ready", "Ready"], ["served", "Served"],
];
const POLL_MS = 10000;
const PAY = {upi: "UPI", cash: "Cash"};

// Served one by one, part way through: dishes cooked and waiting at the
// counter, and dishes still on the tawa. Null for any other order.
const progress = (o) => o.serve === "each" && o.status === "preparing" &&
  o.items.some((l) => l.ready) ? {
    waiting: o.items.filter((l) => l.ready && !l.served),
    onTawa: o.items.filter((l) => !l.ready),
  } : null;
// Self-service: everyone collects at the counter.
const collect = (o) => `Collect your food at the counter. Show token ${o.token}.`;

const partialHeadline = (o, {waiting, onTawa}) => {
  const many = waiting.length > 1;
  const pickUp = waiting.length ?
    `Collect ${many ? "them" : "it"} at the counter while ${many ? "they're" : "it's"} hot. ` : "";
  const rest = onTawa.length === 1 ? "The last one is" : `The other ${onTawa.length} are`;
  return [`${o.items.length - onTawa.length} of ${o.items.length} dishes ready`, `${pickUp}${rest} on the tawa.`];
};

const headline = (o, part) => part ? partialHeadline(o, part) : ({
  pending: ["Order sent!", "Waiting for the kitchen to accept it."],
  accepted: ["Accepted! Now pay to start", `The kitchen has your order. Pay ${o.payOnline ? "here or " : ""}at the counter and it goes on the tawa.`],
  preparing: ["On the tawa", "Paid, thank you. Your food is cooking."],
  ready: ["Ready!", collect(o)],
  served: ["Served. Enjoy!", `Thanks for eating with us, ${o.name}.`],
  rejected: ["Sorry, we couldn't take this order", "You haven't been charged. Please ask at the counter."],
  expired: ["This order has expired", `It wasn't paid within 15 minutes, so we cancelled it. ${o.checking
    ? "If you've just paid, keep this page open: it updates on its own." : "You haven't been charged."}`],
})[o.status];

const when = (t) => new Date(t).toLocaleString("en-IN",
  {weekday: "short", hour: "numeric", minute: "2-digit"});

// Razorpay's checkout script, loaded only when someone pays.
const loadRazorpay = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve();
  const s = document.createElement("script");
  s.src = "https://checkout.razorpay.com/v1/checkout.js";
  s.onload = resolve;
  s.onerror = () => {
    s.remove();
    reject(new Error("Couldn't open UPI payment. Check your internet and try again."));
  };
  document.body.appendChild(s);
});

// Side-view train that sits at the current stop.
const Train = () => (
  <svg width="52" height="34" viewBox="0 0 52 34" aria-hidden="true">
    <rect x="1" y="8" width="22" height="18" rx="4" fill="#FCB80D" stroke="#241A28" strokeWidth="2" />
    <rect x="5" y="12" width="6" height="5" rx="1" fill="#FFF5DA" stroke="#241A28" strokeWidth="1.2" />
    <rect x="13" y="12" width="6" height="5" rx="1" fill="#FFF5DA" stroke="#241A28" strokeWidth="1.2" />
    <path d="M23 19h4" stroke="#241A28" strokeWidth="2.5" />
    <path d="M27 6h14a10 10 0 0 1 10 10v10H27z" fill="#5F2E70" stroke="#241A28" strokeWidth="2" />
    <rect x="31" y="10" width="8" height="7" rx="1.5" fill="#FCB80D" />
    <circle cx="47" cy="22" r="2.5" fill="#FFF5DA" />
    {[8, 17, 33, 44].map((x) => <circle key={x} cx={x} cy="29" r="3.5" fill="#241A28" />)}
  </svg>
);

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

export default function Order() {
  const {id} = useParams();
  const {state, pathname} = useLocation();
  const navigate = useNavigate();
  const {change} = useCart();
  // Show the key once: keep it in memory, drop it from browser history.
  const [recoveryKey] = useState(state?.recoveryKey);
  const [order, setOrder] = useState(null);
  // Countdown: {start, end} times. The server's estimate only changes when the
  // kitchen moves an order on, so the clock ticks here and takes the server's
  // number again only when it's sooner, or more than a minute later.
  const [eta, setEta] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");
  const [rateMsg, setRateMsg] = useState("");
  const [paying, setPaying] = useState(false);
  const [payMsg, setPayMsg] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (state?.recoveryKey) navigate(pathname, {replace: true, state: null});
  }, [state, pathname, navigate]);

  // Check every few seconds while the order is in the kitchen; pause while the
  // phone is locked or the tab hidden, and catch up as soon as it's back.
  useEffect(() => {
    let timer;
    let active = true;
    const load = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      api(`/orders/${id}`).then((o) => {
        setOrder(o);
        // The countdown runs only while the food is on the tawa.
        const end = Date.now() + (o.waitMin || 0) * 60000;
        setEta((e) => o.status !== "preparing" ? null :
          !e ? {start: Math.min(o.preparingAt || Date.now(), Date.now()), end} :
          end < e.end || end > e.end + 60000 ? {...e, end} : e);
        // An expired order may still get a late payment.
        active = o.active || o.checking;
        if (active) timer = setTimeout(load, POLL_MS);
      }, (err) => setError(err.message));
    };
    const onShow = () => active && !document.hidden && load();
    load();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [id, refresh]);

  // The cooking clock shows seconds; the pay deadline only minutes.
  const tickMs = eta ? 1000 : order?.payBy ? 30000 : 0;
  useEffect(() => {
    if (!tickMs) return undefined;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), tickMs);
    return () => clearInterval(t);
  }, [tickMs]);

  if (error) {
    return (
      <main className="wrap stack">
        <p className="error">{error}</p>
        <Link to="/recover">Get my account back</Link>
      </main>
    );
  }
  if (!order) return <PageSkeleton rows={3} />;

  const at = STATIONS.findIndex(([s]) => s === order.status);
  const part = progress(order);
  const [title, sub] = headline(order, part);
  const rate = (dish, stars) => {
    setOrder((o) => ({...o, rated: {...o.rated, [dish]: stars}}));
    setRateMsg("");
    api(`/orders/${id}/rate`, {dish, stars})
        .then(forgetMe, (err) => setRateMsg(err.message));
  };
  // Opens Razorpay's window for the exact amount; the server then checks with
  // Razorpay that the money arrived before the order goes on the tawa.
  const payNow = async () => {
    setPaying(true);
    setPayMsg("");
    let failed = "";
    const finish = (path, body) => api(`/orders/${id}/pay/${path}`, body).then(({paid}) => {
      if (!paid) setPayMsg(failed || "Payment not received yet. If money left your account, this page updates in a minute.");
    }, (err) => setPayMsg(err.message)).finally(() => {
      setPaying(false);
      setRefresh((n) => n + 1);
    });
    try {
      const [p] = await Promise.all([api(`/orders/${id}/pay`, {}), loadRazorpay()]);
      const rzp = new window.Razorpay({
        key: p.key,
        order_id: p.orderId,
        amount: p.amount,
        currency: p.currency,
        name: SITE.name,
        description: `Token ${order.token}`,
        image: `${window.location.origin}/icon-192.png`,
        prefill: order.phone ? {contact: `+91${order.phone}`} : {},
        theme: {color: "#5F2E70"},
        config: {display: {
          blocks: {upi: {name: "Pay with any UPI app", instruments: [{method: "upi"}]}},
          sequence: ["block.upi"],
          preferences: {show_default_blocks: false},
        }},
        handler: (r) => finish("verify", r),
        modal: {ondismiss: () => finish("check", {})},
      });
      // The window stays open to try again; remember why for if they close it.
      rzp.on("payment.failed", (r) => {
        failed = `Payment failed: ${r.error?.description || "please try again"}.`;
      });
      rzp.open();
    } catch (err) {
      setPayMsg(err.message || "Couldn't open UPI payment. Please pay at the counter.");
      setPaying(false);
    }
  };
  const again = () => {
    for (const l of order.items) change(cartKey(l.id, l.jain), l.qty);
    navigate("/checkout");
  };
  const cooking = order.active && order.status === "preparing";
  const left = eta ? Math.max(0, eta.end - now) : 0;
  const done = eta && eta.end > eta.start ?
    Math.min(1, Math.max(0, (now - eta.start) / (eta.end - eta.start))) : 1;
  const secs = Math.floor(left / 1000);
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const mins = Math.ceil(left / 60000);

  return (
    <main className="wrap narrow tracking">
      <article className="ticket-card" aria-label="Your ticket">
        <div className="ticket-top">
          <div className="ticket-token">
            <span>Your token</span>
            <b>{order.token}</b>
          </div>
          <div className="ticket-meta">
            <b>{order.name}</b>
            <span>{order.mode === "take" ? "Takeaway" : order.table ? `Dine-in · Table ${order.table}` : "Dine-in"}</span>
            <span>{when(order.createdAt)}</span>
          </div>
        </div>
        <div className="ticket-tear" aria-hidden="true" />
        <div className="ticket-status" role="status">
          <h1>{title}</h1>
          <p className="muted">{sub}</p>
        </div>
        {part ? (
          <div className="dish-progress" aria-hidden="true">
            {order.items.map((l) => <i key={cartKey(l.id, l.jain)} className={l.ready ? "done" : ""} />)}
          </div>
        ) : at >= 0 && (
          <div className="journey">
            <span className="journey-track" aria-hidden="true">
              <i style={{width: `${at * 25}%`}} />
            </span>
            <span className={`journey-train ${order.active ? "moving" : ""}`}
              style={{left: `calc(var(--inset) + (100% - 2 * var(--inset)) * ${at / 4} - 26px)`}}>
              <Train />
            </span>
            <ol aria-label="Order progress">
              {STATIONS.map(([s, label], i) => (
                <li key={s} className={i < at ? "done" : i === at ? "now" : ""}
                  aria-current={i === at ? "step" : undefined}>{label}</li>
              ))}
            </ol>
          </div>
        )}
      </article>

      {order.status === "accepted" && (
        <section className="pay-card" aria-labelledby="pay-h">
          <div className="row between">
            <h2 id="pay-h">Pay to start cooking</h2>
            <b className="pay-amount">{money(order.total)}</b>
          </div>
          {order.payBy && (
            <p className="pay-deadline" role="timer">
              Please pay within <b>{Math.max(0, Math.ceil((order.payBy - now) / 60000))} min</b>,
              or the order is cancelled.</p>
          )}
          {order.payOnline && <>
            <button className="btn btn-pay block" onClick={payNow} disabled={paying}>
              {paying ? "Waiting for payment…" : `Pay ${money(order.total)} with UPI`}
            </button>
            <p className="pay-apps">Google Pay, PhonePe, Paytm or any UPI app, secured by Razorpay. It goes on the tawa as soon as it's paid.</p>
            {payMsg && <p className="pay-msg" role="alert">{payMsg}</p>}
            <p className="pay-or"><span>or pay at the counter</span></p>
          </>}
          <ol className="numbered">
            <li><span>1</span><p>Go to the counter and say <b>token {order.token}</b></p></li>
            <li><span>2</span><p>Pay by <b>{order.payOnline ? "cash or UPI" : PAY[order.pay]}</b>{!order.payOnline && ", as you chose"}</p></li>
            <li><span>3</span><p>Your food goes straight on the tawa</p></li>
          </ol>
        </section>
      )}

      {recoveryKey && (
        <KeyCard recoveryKey={recoveryKey}>
          <p>No sign-up needed. If you change phones or clear your browser, this
            key brings your orders back.</p>
        </KeyCard>
      )}

      {order.status === "pending" && order.active && (
        <section className="eta-card" aria-label="Your place in line">
          <span className="eta-ring" style={{"--done": "0%"}}>
            <span><b>{order.ahead || "Next"}</b>
              <small>{order.ahead ? "ahead of you" : "in line"}</small></span>
          </span>
          <p>
            <b>Waiting for the kitchen</b>
            {`Your timer starts when your food goes on the tawa. Expected wait about ${order.waitMin} min.`}
          </p>
        </section>
      )}

      {part?.waiting.length > 0 && (
        <section className="ready-now" aria-labelledby="ready-h">
          <h2 id="ready-h"><span className="live-dot" />Ready now</h2>
          <ul>
            {part.waiting.map((l) => (
              <li key={cartKey(l.id, l.jain)}>
                <DishPic src={l.img} />
                <span>{l.qty > 1 && `${l.qty} × `}{l.name}{l.jain && <JainTag text="Jain" />}</span>
              </li>
            ))}
          </ul>
          <p><b>Collect at the counter</b> · show token {order.token}</p>
        </section>
      )}

      {eta && cooking && (
        <section className="eta-card" aria-label="Time left">
          <span className="eta-ring" style={{"--done": `${Math.round(done * 100)}%`}}>
            <span role="timer"><b>{left ? clock : "0:00"}</b>
              <small>{left ? "min left" : "any moment"}</small></span>
          </span>
          <p>
            {part ? <>
              <b>{part.onTawa.length === 1 ? part.onTawa[0].name : `The other ${part.onTawa.length} dishes`}{" "}
                {left ? `in about ${mins} min` : "any moment"}</b>
              Still on the tawa.
            </> : <>
              <b>{left ? `Ready in about ${mins} min` : "Almost ready"}</b>
              Your food is on the tawa.
            </>}
          </p>
        </section>
      )}

      {order.status === "served" && (
        <section className="card stack-sm" aria-labelledby="rate-h">
          <h2 id="rate-h">How was it?</h2>
          <p className="muted small">Tap the stars for each dish. It helps others pick.</p>
          {/* One rating per dish, even if it came Regular and Jain. */}
          {order.items.filter((l, i, all) => all.findIndex((x) => x.id === l.id) === i).map((l) => (
            <RateDish key={l.id} line={l} stars={order.rated?.[l.id] || 0}
              onRate={(n) => rate(l.id, n)} />
          ))}
          {rateMsg && <p className="error" role="alert">{rateMsg}</p>}
        </section>
      )}
      {!order.active && (
        <button className="btn btn-primary block" onClick={again}>Order the same again</button>
      )}

      <section className="card stack-sm" aria-labelledby="items-h">
        <h2 id="items-h">Your order</h2>
        {order.items.map((l) => (
          <div key={cartKey(l.id, l.jain)} className="order-line">
            <DishPic src={l.img} />
            <span className="grow">
              <b>{l.qty > 1 && `${l.qty} × `}{l.name}{l.jain && <JainTag text="Jain" />}</b>
              {order.serve === "each" && cooking && (
                <small className={`line-state ${l.ready ? "is-ready" : ""}`}>
                  {l.served ? "Collected" : l.ready ? "Ready" : "On the tawa"}</small>
              )}
            </span>
            <span>{money(l.qty * l.price)}</span>
          </div>
        ))}
        {order.packing > 0 && (
          <p className="row between"><span>Packaging charges</span><span>{money(order.packing)}</span></p>
        )}
        {order.hungry && (
          <p className="row between"><span>⚡ I'm Hungry</span><span>{money(order.hungryFee)}</span></p>
        )}
        <p className="row between total">
          {order.paidOnline ? (
            <span className="paid-total">Total
              <span className="tag tag-green paid-badge"><Icon d={P.check} size={14} width={3} />Paid online</span>
            </span>
          ) : <span>Total · {PAY[order.pay]}</span>}<span>{money(order.total)}</span>
        </p>
      </section>
      {order.refundDue && (
        <p className="error" role="alert">
          Your online payment of {money(order.total)} came through after this order was
          {["rejected", "expired"].includes(order.status) ? " cancelled" : " paid at the counter"}. Please show
          this page at the counter and we'll refund you.
        </p>
      )}
      {order.active && <p className="muted small center">This page updates on its own.</p>}
      <Link to="/menu" className="see-all track-more">Order something more <Arrow /></Link>
    </main>
  );
}
