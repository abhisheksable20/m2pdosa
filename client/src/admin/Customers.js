import {useState} from "react";
import {useSearchParams} from "react-router-dom";
import {money, useLoad} from "../api";
import {adminApi, itemsText, when} from "./firebase";
import PageHead from "./ui";
import {Spinner} from "../components/Skeleton";
import {Arrow} from "../components/icons";

function Customer({c, onBlock, onBack}) {
  const {data, error} = useLoad(() => adminApi(`/customers/${c.uid}`), [c.uid]);
  const toggle = () => {
    if (!c.blocked && !window.confirm(`Block ${c.name}? They won't be able to order.`)) return;
    adminApi(`/customers/${c.uid}/block`, "POST", {blocked: !c.blocked}).then(onBlock);
  };
  return (
    <section className="stack grow-main" aria-label={`${c.name}'s orders`}>
      <button className="cust-back" onClick={onBack}>
        <Arrow size={18} />All customers
      </button>
      <div className="card row between">
        <div>
          <h2>{c.name}</h2>
          <span className="muted">{c.phone ? `+91 ${c.phone}` : "No phone given"}</span>
        </div>
        <button className="btn btn-outline" onClick={toggle}>
          {c.blocked ? "Unblock" : "Block customer"}
        </button>
        {c.blocked && <p className="error">Blocked: can't place new orders.</p>}
      </div>
      <div className="stats">
        <div className="card stat dark"><span>Total spent</span><b>{money(c.spent)}</b></div>
        <div className="card stat"><span>Paid orders</span><b>{c.orders}</b></div>
        <div className="card stat"><span>Average order</span>
          <b>{money(Math.round(c.spent / c.orders))}</b></div>
      </div>
      <h3>Order history</h3>
      {error && <p className="error">{error.message}</p>}
      {!data && !error && <Spinner />}
      {data?.orders.map((o) => (
        <article key={o.id} className="card order-row">
          <span className="grow">
            <small className="muted">{when(o.createdAt)} · Token #{o.token} ·
              {o.pay === "upi" ? " UPI" : " Cash"} · {o.status}</small><br />
            {itemsText(o.items)}
          </span>
          <b>{money(o.total)}</b>
        </article>
      ))}
    </section>
  );
}

export default function Customers() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [reload, setReload] = useState(0);
  const {data, error} = useLoad(() => adminApi("/customers"), [reload]);

  const all = data?.customers || [];
  const s = q.trim().toLowerCase();
  const list = all.filter((c) => !s || c.name.toLowerCase().includes(s) ||
    (c.phone || "").includes(s));
  const picked = all.find((c) => c.uid === params.get("uid"));

  return (
    <>
      <PageHead title="Customers"
        sub={data ? `${all.length} people have ordered` : "Everyone who has ordered"} />
      {error && <p className="error">{error.message}</p>}
      {!data && !error && <Spinner />}
      {/* Phones show the list or one customer, not both stacked. */}
      <div className={`split${picked ? " picked" : ""}`}>
        <section className="stack-sm cart cust-list" aria-label="Customer list">
          <input type="search" placeholder="Search name or phone…"
            aria-label="Search customers" value={q} onChange={(e) => setQ(e.target.value)} />
          {list.map((c) => (
            <button key={c.uid} className="card cust" aria-pressed={c === picked}
              onClick={() => {
                setParams({uid: c.uid});
                window.scrollTo(0, 0);
              }}>
              <span className="avatar" aria-hidden="true">{c.name[0].toUpperCase()}</span>
              <span className="grow">
                <b>{c.name}</b>{c.blocked && <span className="tag tag-red"> Blocked</span>}<br />
                <small>{c.orders} order{c.orders === 1 ? "" : "s"}</small>
              </span>
              <b>{money(c.spent)}</b>
            </button>
          ))}
          {data && !list.length && <p className="muted">No customers found.</p>}
        </section>
        {picked
          ? <Customer key={picked.uid} c={picked} onBlock={() => setReload(reload + 1)}
            onBack={() => setParams({})} />
          : <p className="muted grow-main">Pick a customer to see their orders.</p>}
      </div>
    </>
  );
}
