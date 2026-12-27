import {lazy, Suspense, useEffect, useRef, useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {api, forgetMe, loadMenu, money, store, useLoad} from "../api";
import {cartLines, packingOf, useCart} from "../cart";
import {prepText} from "../components/DishRow";
import {Arrow, Clock, Icon, P, Plate, Trash} from "../components/icons";
import Stepper from "../components/Stepper";
import {JainTag} from "../components/Jain";
import {SITE} from "../site";

// Only first-time customers who open a policy need the legal text.
const PolicySheet = lazy(() => import("../components/PolicySheet"));

const PAYS = [
  ["cash", "Cash at counter", "Pay at the counter once we accept"],
  ["upi", "UPI", "Pay by UPI once we accept"],
];

// Asked once, on the first order. Agreeing again is only needed after the
// policies change, because the saved value is their "updated" date.
const AGREE_POINTS = ["Pay only after we accept your order",
  "Full refund if we can't serve you", "We never sell your data"];

export default function Checkout() {
  const navigate = useNavigate();
  const {cart, change, clear} = useCart();
  const menu = useLoad(loadMenu).data;
  const [quote, setQuote] = useState(0); // bump to re-read the kitchen
  const kitchen = useLoad(() => api("/kitchen"), [quote]).data;
  const [hungry, setHungry] = useState(false);
  const [form, setForm] = useState({
    name: store.get("name") || "", phone: store.get("phone") || "",
    mode: "dine", table: "", notes: "", pay: "cash",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mustAgree] = useState(() => store.get("agreed") !== SITE.legalUpdated);
  const [agreed, setAgreed] = useState(false);
  const [policy, setPolicy] = useState(null); // tab open in the policy sheet
  // Phones: a Send bar stays at the bottom until the real Send button scrolls in.
  const sendRef = useRef(null);
  const agreeRef = useRef(null);
  const [sendSeen, setSendSeen] = useState(false);
  useEffect(() => {
    const el = sendRef.current;
    if (!el || !window.IntersectionObserver) return undefined;
    const obs = new IntersectionObserver(([e]) => setSendSeen(e.isIntersecting));
    obs.observe(el);
    return () => obs.disconnect();
  });

  const set = (k) => (e) => setForm({...form, [k]: e.target.value});
  const {lines, dropped, total} = cartLines(cart, menu?.items || []);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  // This cart's cook time, on top of the orders already in the queue.
  const cookMin = lines.reduce((n, l) => n + l.qty * l.prepMin, 0);
  // Boxes and cups, charged per dish only for takeaway.
  const packOf = lines.filter((l) => l.pack > 0);
  const packAll = packingOf(packOf);
  const take = form.mode === "take";
  const packing = take ? packAll : 0;
  const myCook = kitchen ? Math.ceil(cookMin / kitchen.tawas) : 0;
  const readyMin = kitchen && kitchen.waitMin + myCook;
  const fast = kitchen?.hungry;
  const rush = hungry && fast; // only while it's still offered
  const toPay = total + packing + (rush ? fast.fee : 0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api("/orders", {
        ...form, items: lines.map((l) => ({id: l.id, qty: l.qty, ...(l.jain && {jain: true})})),
        ...(rush && {hungry: true, hungryFee: fast.fee}),
      });
      store.set("hasAccount", "1");
      if (mustAgree) store.set("agreed", SITE.legalUpdated);
      forgetMe();
      store.set("name", form.name);
      store.set("phone", form.phone);
      clear();
      navigate(`/order/${res.id}`, {state: {recoveryKey: res.recoveryKey}});
    } catch (err) {
      setError(err.message);
      setBusy(false);
      if (err.status === 409) setQuote((n) => n + 1); // I'm Hungry price moved
    }
  };

  // From the bottom bar: show what's missing first, else send.
  const sendFromBar = () => {
    const f = document.getElementById("checkout");
    if (!f.reportValidity()) return;
    if (mustAgree && !agreed) {
      agreeRef.current.scrollIntoView({behavior: "smooth", block: "center"});
      agreeRef.current.querySelector("input").focus({preventScroll: true});
      return;
    }
    f.requestSubmit();
  };

  if (menu && !lines.length) {
    return (
      <main className="wrap narrow stack center">
        <Plate size={160} />
        <h1>Your basket is empty</h1>
        <p className="muted">Pick a dosa or two and they'll show up here.</p>
        <Link to="/menu" className="btn btn-primary">Browse the menu</Link>
      </main>
    );
  }

  // Radio buttons drawn as tappable options.
  const options = (k, list, className) => list.map(([v, label, hint]) => (
    <label key={v} className={`${className} ${form[k] === v ? "on" : ""}`}>
      <input type="radio" name={k} value={v} checked={form[k] === v}
        onChange={() => setForm({...form, [k]: v})} />
      <span><b>{label}</b>{hint && <small>{hint}</small>}</span>
    </label>
  ));

  return (
    <main className="wrap checkout">
      <h1>Checkout</h1>
      <div className="co-grid">
        <form id="checkout" className="co-main" onSubmit={submit}>
          <section className="co-card" aria-labelledby="basket-h">
            <div className="co-title">
              <h2 id="basket-h"><span>1</span>Your basket</h2>
              <span className="muted small">{count} item{count === 1 ? "" : "s"}</span>
            </div>
            {lines.map((l) => (
              <div key={l.key} className="co-line">
                <span className="co-thumb">
                  {l.img ? <img src={l.img} alt="" /> : <Plate size={44} />}
                </span>
                <span className="co-name">
                  <b>{l.name}</b>
                  {l.jain && <JainTag text="Jain" />}
                  <small className="muted prep"><Clock size={13} />{prepText(l)} · {money(l.finalPrice)} each</small>
                </span>
                <Stepper name={l.name} qty={l.qty} className="stepper light"
                  onChange={(by) => change(l.key, by)} />
                <b className="co-amount">{money(l.qty * l.finalPrice)}</b>
                {take && (l.pack > 0
                  ? <span className="co-pack"><Icon d={P.box} size={12} />+{money(l.qty * l.pack)} packing</span>
                  : <span className="co-pack off">No packing</span>)}
                <button type="button" className="co-remove" aria-label={`Remove ${l.name}`}
                  onClick={() => change(l.key, -l.qty)}><Trash /></button>
              </div>
            ))}
            {dropped.length > 0 && (
              <p className="error" role="alert">
                Taken out of your basket: {dropped.map((l) => `${l.name}${l.jain ? " (Jain)" : ""}`).join(", ")}.{" "}
                {dropped.length === 1 ? "It isn't" : "They aren't"} available that way right now.{" "}
                <button type="button" className="link" onClick={() => dropped.forEach((l) => change(l.key, -l.qty))}>OK</button>
              </p>
            )}
            {lines.length > 1 && (
              <p className="muted small">Each dish comes to you as soon as it's ready, so every one is hot.</p>
            )}
            <Link to="/menu" className="see-all">Add more dishes <Arrow /></Link>
          </section>

          <section className="co-card" aria-labelledby="details-h">
            <h2 id="details-h" className="co-title"><span>2</span>Your details</h2>
            <div className="co-fields">
              <label>Your name
                <input required maxLength={40} autoComplete="given-name"
                  value={form.name} onChange={set("name")} />
              </label>
              <label><span>Mobile <span className="muted">(optional)</span></span>
                <input type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}"
                  maxLength={10} placeholder="98XXXXXXXX" autoComplete="tel-national"
                  value={form.phone} onChange={set("phone")} />
              </label>
            </div>
            <small className="muted">We'll only call if we can't find you when your order is
              ready. It's not used to log in.</small>
            <fieldset>
              <legend>Eating here or taking it away?</legend>
              <div className="segment">{options("mode", [
                ["dine", "Dine-in", packAll ? "No packing" : ""],
                ["take", "Takeaway", packAll ? `+${money(packAll)} packing` : ""],
              ], "seg")}</div>
            </fieldset>
            <div className="co-fields">
              {form.mode === "dine" && (
                <label><span>Table number <span className="muted">(optional)</span></span>
                  <input maxLength={6} inputMode="numeric" value={form.table}
                    onChange={set("table")} />
                </label>
              )}
              <label className="co-notes"><span>Anything we should know? <span className="muted">(optional)</span></span>
                <input maxLength={200} placeholder="Less spicy, no onion…"
                  value={form.notes} onChange={set("notes")} />
              </label>
            </div>
          </section>

          <section className="co-card" aria-labelledby="pay-h">
            <h2 id="pay-h" className="co-title"><span>3</span>How will you pay?</h2>
            <div className="pay-options">{options("pay", PAYS, "pay-option")}</div>
          </section>
        </form>

        <aside className="co-side" aria-label="Order summary">
          {kitchen && (
            <div className="co-eta">
              <Clock size={28} />
              <span>
                <small>Ready in about</small>
                <b>{rush ? fast.waitMin + myCook : readyMin} min</b>
                <small>{kitchen.queue ? `${kitchen.queue} order${kitchen.queue > 1 ? "s" : ""} ahead of you`
                  : "No orders ahead of you"}</small>
              </span>
            </div>
          )}
          {fast && (
            <label className={`hungry ${rush ? "on" : ""}`}>
              <input type="checkbox" checked={!!rush}
                onChange={(e) => setHungry(e.target.checked)} />
              <span className="grow">
                <b>⚡ I'm Hungry · +{money(fast.fee)}</b>
                <small>Skip the queue: ready in about {fast.waitMin + myCook} min
                  instead of {readyMin}.</small>
              </span>
            </label>
          )}
          <div className="co-bill">
            <h2>Bill</h2>
            <p className="row between"><span>Item total</span><span>{money(total)}</span></p>
            {packing > 0 && (
              <div className="co-packing">
                <p className="row between">
                  <span><Icon d={P.box} size={16} />Packaging charges</span>
                  <span>{money(packing)}</span>
                </p>
                <ul>
                  {packOf.map((l) => (
                    <li key={l.key} className="row between">
                      <span>{l.name}{l.jain && " (Jain)"} × {l.qty}</span><span>{money(l.qty * l.pack)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {!take && packAll > 0 && (
              <p className="muted small">No packaging charge when you eat here.
                Takeaway adds {money(packAll)} for boxes and cups.</p>
            )}
            {rush && <p className="row between"><span>⚡ I'm Hungry</span><span>{money(fast.fee)}</span></p>}
            <p className="row between total"><span>To pay</span><span>{money(toPay)}</span></p>
            {mustAgree && (
              <div ref={agreeRef} className={`co-agree ${agreed ? "on" : ""}`}>
                <b>Before your first order</b>
                <ul>{AGREE_POINTS.map((t) => <li key={t}>{t}</li>)}</ul>
                <label>
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
                  <span>I agree to the{" "}
                    <button type="button" className="link inline" onClick={() => setPolicy("terms")}>Terms</button> and{" "}
                    <button type="button" className="link inline" onClick={() => setPolicy("privacy")}>Privacy policy</button>,
                    and I've read the{" "}
                    <button type="button" className="link inline" onClick={() => setPolicy("refunds")}>Refund policy</button>.
                  </span>
                </label>
              </div>
            )}
            {error && <p className="error" role="alert">{error}</p>}
            <button ref={sendRef} form="checkout" className="btn btn-primary block"
              disabled={busy || !menu || (mustAgree && !agreed)}>
              {busy ? "Sending…" : `Send order · ${money(toPay)}`}
            </button>
            {mustAgree && !agreed && <p className="muted small center">Tick the box above to send your order.</p>}
            <p className="muted small center">The kitchen accepts your order first.
              Then you pay and we start cooking.</p>
          </div>
        </aside>
      </div>
      <div className="co-sticky" hidden={sendSeen}>
        <span><small>To pay</small><b>{money(toPay)}</b></span>
        <button type="button" className="btn btn-primary" disabled={busy || !menu} onClick={sendFromBar}>
          {busy ? "Sending…" : "Send order"}<Arrow />
        </button>
      </div>
      {policy && (
        <Suspense fallback={null}>
          <PolicySheet tab={policy} onClose={() => setPolicy(null)}
            onAgree={() => { setAgreed(true); setPolicy(null); }} />
        </Suspense>
      )}
    </main>
  );
}
