import {useState} from "react";
import {Link} from "react-router-dom";
import {api, hasAccount, money, useLoad} from "../api";
import KeyCard from "../components/KeyCard";

const LABEL = {
  pending: "Waiting", accepted: "Accepted", preparing: "Cooking",
  ready: "Ready", served: "Served", rejected: "Not accepted",
};
const when = (t) => new Date(t).toLocaleString("en-IN",
  {day: "numeric", month: "short", hour: "numeric", minute: "2-digit"});

export default function MyOrders() {
  const [reload, setReload] = useState(0);
  const {data, error} = useLoad(
    () => hasAccount() ? api("/me") : Promise.resolve(null), [reload]);
  const [newKey, setNewKey] = useState("");
  const [typed, setTyped] = useState("");
  const [msg, setMsg] = useState("");

  const makeKey = () => api("/recovery/create", {})
    .then((r) => setNewKey(r.recoveryKey), (err) => setMsg(err.message));
  const confirm = async (e) => {
    e.preventDefault();
    try {
      await api("/recovery/confirm", {recoveryKey: typed});
      setNewKey("");
      setReload(reload + 1);
    } catch (err) {
      setMsg(err.message);
    }
  };

  if (error || data === null) {
    return (
      <main className="wrap narrow stack">
        <h1>My orders</h1>
        <p>{error?.status === 401 ?
          "You were signed out on this device." :
          "Your orders will appear here after your first order."}</p>
        <Link to="/menu" className="btn btn-primary">Browse the menu</Link>
        <Link to="/recover">Have a recovery key? Get your account back</Link>
      </main>
    );
  }
  if (!data) return <main className="wrap"><p>Loading…</p></main>;

  const {orders, spent, paidCount, recovery} = data;
  return (
    <main className="wrap stack">
      <div className="row between">
        <h1>My orders</h1>
        <Link to="/recover" className="btn btn-outline">Get my account back</Link>
      </div>
      <div className="stats">
        <div className="card stat dark"><span>Total spent</span>
          <b>{money(spent)}</b></div>
        <div className="card stat"><span>Orders</span><b>{paidCount}</b></div>
        {paidCount > 0 && <div className="card stat"><span>Average order</span>
          <b>{money(Math.round(spent / paidCount))}</b></div>}
      </div>

      {newKey ? (
        <KeyCard recoveryKey={newKey} title="Your new recovery key">
          <form className="row" onSubmit={confirm}>
            <input className="grow" aria-label="Type the key to confirm"
              placeholder="Type it here to confirm you saved it"
              value={typed} onChange={(e) => setTyped(e.target.value)} />
            <button className="btn btn-plum">Confirm</button>
          </form>
          {msg && <p className="error">{msg}</p>}
        </KeyCard>
      ) : (
        <section className="card row between">
          <span>{recovery.confirmed ? "✓ Recovery key saved" :
            "⚠ Save a recovery key so you don't lose your orders."}</span>
          <button className="btn btn-outline" onClick={makeKey}>
            {recovery.exists ? "Make a new key" : "Create a key"}
          </button>
          {msg && <p className="error">{msg}</p>}
        </section>
      )}

      <section className="stack-sm">
        <h2>Past orders</h2>
        {orders.map((o) => (
          <Link key={o.id} to={`/order/${o.id}`} className="card order-row">
            <span className="grow">
              <small className="muted">{when(o.createdAt)} · Token #{o.token}
                · {LABEL[o.status]}</small>
              {o.status === "served" && o.items.some((i) => !o.rated?.[i.id]) &&
                <span className="tag">Rate it ★</span>}<br />
              {o.items.map((i) => `${i.qty > 1 ? `${i.qty} × ` : ""}${i.name}`)
                .join(", ")}
            </span>
            <b>{money(o.total)}</b>
          </Link>
        ))}
      </section>
    </main>
  );
}
