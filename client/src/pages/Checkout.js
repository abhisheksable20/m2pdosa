import {useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {api, loadMenu, money, store, useLoad} from "../api";
import {cartLines, useCart} from "../cart";

export default function Checkout() {
  const navigate = useNavigate();
  const {cart, clear} = useCart();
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

  const set = (k) => (e) => setForm({...form, [k]: e.target.value});
  const {lines, total} = cartLines(cart, menu?.items || []);
  // This cart's cook time, on top of the orders already in the queue.
  const cookMin = lines.reduce((n, l) => n + l.qty * l.prepMin, 0);
  const myCook = kitchen ? Math.ceil(cookMin / kitchen.tawas) : 0;
  const readyMin = kitchen && kitchen.waitMin + myCook;
  const fast = kitchen?.hungry;
  const rush = hungry && fast; // only while it's still offered
  const toPay = total + (rush ? fast.fee : 0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api("/orders", {
        ...form, items: lines.map((l) => ({id: l.id, qty: l.qty})),
        ...(rush && {hungry: true, hungryFee: fast.fee}),
      });
      store.set("hasAccount", "1");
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

  if (menu && !lines.length) {
    return (
      <main className="wrap stack">
        <h1>Your cart is empty</h1>
        <Link to="/menu" className="btn btn-primary">Browse the menu</Link>
      </main>
    );
  }

  const choice = (k, v, label) => (
    <button type="button" aria-pressed={form[k] === v}
      onClick={() => setForm({...form, [k]: v})}>{label}</button>
  );

  return (
    <main className="wrap split">
      <form id="checkout" className="card stack grow-main" onSubmit={submit}>
        <h1>Almost there!</h1>
        {kitchen && (
          <p className="note">
            {kitchen.queue ? `${kitchen.queue} order${kitchen.queue > 1 ? "s" : ""} ahead`
              : "No orders ahead"} · ready in about {readyMin} min
          </p>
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
        <label>Your name
          <input required maxLength={40} autoComplete="given-name"
            value={form.name} onChange={set("name")} />
        </label>
        <label>Mobile number <span className="muted">(optional)</span>
          <input type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}"
            maxLength={10} placeholder="98XXXXXXXX" autoComplete="tel-national"
            value={form.phone} onChange={set("phone")} />
          <small className="muted">Only for a “your order is ready” text.
            It's not used to log in.</small>
        </label>
        <fieldset>
          <legend>Dine-in or takeaway?</legend>
          <div className="chips">
            {choice("mode", "dine", "Dine-in")}
            {choice("mode", "take", "Takeaway")}
          </div>
        </fieldset>
        {form.mode === "dine" && (
          <label>Table number <span className="muted">(optional)</span>
            <input maxLength={6} inputMode="numeric" value={form.table}
              onChange={set("table")} />
          </label>
        )}
        <label>Anything we should know? <span className="muted">(optional)</span>
          <textarea rows={2} maxLength={200} placeholder="Less spicy, no onion…"
            value={form.notes} onChange={set("notes")} />
        </label>
        <fieldset>
          <legend>How will you pay?</legend>
          <div className="chips">
            {choice("pay", "cash", "Cash at counter")}
            {choice("pay", "upi", "UPI")}
          </div>
        </fieldset>
      </form>

      <aside className="card cart" aria-label="Order summary">
        <h2>Order summary</h2>
        {lines.map((l) => (
          <p key={l.id} className="row between">
            <span>{l.qty} × {l.name}<br />
              <small className="muted">⏱ {l.prepMin} min each</small></span>
            <span>{money(l.qty * l.finalPrice)}</span>
          </p>
        ))}
        <p className="row between muted small">
          <span>Cooking time</span><span>~{Math.ceil(cookMin / (kitchen?.tawas || 1))} min</span>
        </p>
        {rush && (
          <p className="row between"><span>⚡ I'm Hungry</span><span>{money(fast.fee)}</span></p>
        )}
        <p className="row between total"><span>Total</span><span>{money(toPay)}</span></p>
        {error && <p className="error" role="alert">{error}</p>}
        <button form="checkout" className="btn btn-primary block"
          disabled={busy || !menu}>
          {busy ? "Sending…" : `Send order · ${money(toPay)}`}
        </button>
        <p className="muted small center">
          The kitchen accepts your order first. Then you pay and get cooking.
        </p>
      </aside>
    </main>
  );
}
