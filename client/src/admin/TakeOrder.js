import {useMemo, useState} from "react";
import {Link} from "react-router-dom";
import {loadMenu, money, useLoad} from "../api";
import Stepper from "../components/Stepper";
import {adminApi} from "./firebase";
import PageHead from "./ui";
import {Spinner} from "../components/Skeleton";

const BLANK = {name: "", phone: "", mode: "dine", table: "", notes: "", pay: "cash", paid: true};
const MODES = [["dine", "Dine-in"], ["take", "Takeaway"]];
const PAYS = [["cash", "Cash"], ["upi", "UPI"]];

// Order for a customer at the counter who doesn't have their phone.
export default function TakeOrder() {
  const {data, error} = useLoad(loadMenu);
  const [cart, setCart] = useState({});
  const [form, setForm] = useState(BLANK);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [placed, setPlaced] = useState(null);

  const items = useMemo(() => (data?.items || []).filter((i) => i.available), [data]);
  const sections = useMemo(() => [...new Set(items.map((i) => i.category))], [items]);
  const section = cat || sections[0];
  const s = q.trim().toLowerCase();
  const shown = items.filter((i) => s ? i.name.toLowerCase().includes(s) : i.category === section);
  const lines = items.filter((i) => cart[i.id]).map((i) => ({...i, qty: cart[i.id]}));
  const total = lines.reduce((n, l) => n + l.qty * l.finalPrice, 0);
  const count = lines.reduce((n, l) => n + l.qty, 0);

  const change = (id, by) => setCart((c) => {
    const qty = Math.min(20, (c[id] || 0) + by);
    const next = {...c, [id]: qty};
    if (qty <= 0) delete next[id];
    return next;
  });
  const set = (k) => (e) => setForm({...form, [k]: e.target.value});
  const options = (k, list) => list.map(([v, label]) => (
    <label key={v} className={`seg ${form[k] === v ? "on" : ""}`}>
      <input type="radio" name={k} checked={form[k] === v}
        onChange={() => setForm({...form, [k]: v})} />{label}
    </label>
  ));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await adminApi("/orders", "POST", {
        ...form, name: form.name.trim() || "Walk-in",
        items: lines.map((l) => ({id: l.id, qty: l.qty})),
      });
      setPlaced({...res, paid: form.paid});
      setCart({});
      setForm(BLANK);
      setQ("");
    } catch (err) {
      setMsg(err.message);
    }
    setBusy(false);
  };

  if (placed) {
    return (
      <section className="card placed" aria-live="polite">
        <span className="muted">Order placed · token</span>
        <b className="placed-token">#{placed.token}</b>
        <p>{money(placed.total)} · {placed.paid ? "Paid, now on the tawa" : "Waiting for payment"}</p>
        <p className="muted small">Tell the customer their token. It's on the Live orders board.</p>
        <div className="row">
          <button className="btn btn-primary" onClick={() => setPlaced(null)}>Take another order</button>
          <Link to="/admin" className="btn btn-outline">Live orders</Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <PageHead title="Take an order" sub="For customers at the counter without their phone." />
      {error && <p className="error">{error.message}</p>}
      {!data && !error && <Spinner />}
      <div className="take-grid">
        <section className="card stack-sm" aria-label="Dishes">
          <input type="search" placeholder="Search dishes…" aria-label="Search dishes"
            value={q} onChange={(e) => setQ(e.target.value)} />
          {!s && (
            <div className="chips">
              {sections.map((c) => (
                <button key={c} type="button" aria-pressed={c === section} onClick={() => setCat(c)}>{c}</button>
              ))}
            </div>
          )}
          <div className="pick-grid">
            {shown.map((i) => (
              <button key={i.id} type="button" className={`pick ${cart[i.id] ? "in" : ""}`}
                onClick={() => change(i.id, 1)} aria-label={`Add ${i.name}`}>
                <span>{i.name}</span>
                <b>{money(i.finalPrice)}</b>
                {cart[i.id] > 0 && <span className="pick-qty">{cart[i.id]}</span>}
              </button>
            ))}
            {data && !shown.length && <p className="muted">No dishes match.</p>}
          </div>
        </section>

        <form id="take-order" className="card take-order" onSubmit={submit}>
          <h2>Order {count > 0 && <span className="muted small">· {count} item{count > 1 ? "s" : ""}</span>}</h2>
          {!lines.length && <p className="muted small">Tap dishes on the left to add them.</p>}
          {lines.map((l) => (
            <div key={l.id} className="take-line">
              <span className="grow">{l.name}<small className="muted">{money(l.finalPrice)} each</small></span>
              <Stepper name={l.name} qty={l.qty} className="stepper light" onChange={(by) => change(l.id, by)} />
              <b>{money(l.qty * l.finalPrice)}</b>
            </div>
          ))}
          <div className="co-fields">
            <label><span>Name <span className="muted">(optional)</span></span>
              <input maxLength={40} placeholder="Walk-in" value={form.name} onChange={set("name")} /></label>
            <label><span>Phone <span className="muted">(optional, to call)</span></span>
              <input type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10}
                value={form.phone} onChange={set("phone")} /></label>
          </div>
          <div className="segment">{options("mode", MODES)}</div>
          <div className="co-fields">
            {form.mode === "dine" && (
              <label>Table <input maxLength={6} inputMode="numeric" value={form.table} onChange={set("table")} /></label>
            )}
            <label>Note <input maxLength={200} placeholder="Less spicy…" value={form.notes} onChange={set("notes")} /></label>
          </div>
          <div className="segment">{options("pay", PAYS)}</div>
          <label className="switch-row">
            <span><b>Paid now</b><small className="muted">Off: it waits on the board for payment</small></span>
            <input type="checkbox" role="switch" className="switch" checked={form.paid}
              onChange={(e) => setForm({...form, paid: e.target.checked})} />
          </label>
          <p className="row between total"><span>Total</span><span>{money(total)}</span></p>
          {msg && <p className="error" role="alert">{msg}</p>}
          <button className="btn btn-primary block" disabled={busy || !lines.length}>
            {busy ? "Placing…" : `Place order · ${money(total)}`}
          </button>
        </form>
      </div>
      {count > 0 && (
        <a href="#take-order" className="take-jump">
          {count} item{count > 1 ? "s" : ""} · {money(total)}<b>Review order ↓</b>
        </a>
      )}
    </>
  );
}
