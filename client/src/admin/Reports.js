import {useState} from "react";
import {loadMenu, money, useLoad} from "../api";
import {adminApi, today} from "./firebase";
import PageHead from "./ui";
import {Spinner} from "../components/Skeleton";

// Date ranges in India time.
const ranges = (month) => {
  const t = today();
  const y = t.slice(0, 4);
  const [my, mm] = month.split("-").map(Number);
  const last = new Date(Date.UTC(my, mm, 0)).getUTCDate();
  return {
    today: [t, t],
    month: [`${month}-01`, `${month}-${String(last).padStart(2, "0")}`],
    year: [`${y}-01-01`, `${y}-12-31`],
  };
};

export default function Reports() {
  const [period, setPeriod] = useState("today");
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const [from, to] = ranges(month)[period];
  const {data, error} = useLoad(
    () => adminApi(`/reports?from=${from}&to=${to}`), [from, to]);
  const menu = useLoad(loadMenu).data;

  // Every dish on the menu, with zero for ones that didn't sell.
  const sold = new Map((data?.dishes || []).map((d) => [d.id, d]));
  const rows = [...(data?.dishes || []), ...(menu?.items || [])
    .filter((i) => !sold.has(i.id))
    .map((i) => ({id: i.id, name: i.name, qty: 0, revenue: 0}))];
  const top = (data?.dishes || []).slice(0, 8);
  const max = top[0]?.qty || 1;

  return (
    <>
      <PageHead title="Reports" sub="Sales and best-performing dishes.">
        <div className="row">
          <div className="chips">
            {[["today", "Today"], ["month", "Month"], ["year", "This year"]].map(([k, l]) => (
              <button key={k} aria-pressed={period === k} onClick={() => setPeriod(k)}>{l}</button>
            ))}
          </div>
          {period === "month" && (
            <input type="month" aria-label="Month" value={month} max={today().slice(0, 7)}
              onChange={(e) => e.target.value && setMonth(e.target.value)} />
          )}
        </div>
      </PageHead>
      {error && <p className="error">{error.message}</p>}
      {!data && !error && <Spinner />}
      {data && (
        <>
          <div className="stats">
            <div className="card stat dark"><span>Revenue</span><b>{money(data.revenue)}</b></div>
            <div className="card stat"><span>Paid orders</span><b>{data.orders}</b></div>
            <div className="card stat"><span>Average order</span>
              <b>{money(data.orders ? Math.round(data.revenue / data.orders) : 0)}</b></div>
            {data.hungry > 0 && ( // from before I'm Hungry was removed
              <div className="card stat"><span>⚡ I'm Hungry fees</span>
                <b>{money(data.hungry)}</b>
                <small className="muted">{data.hungryOrders} priority orders</small></div>
            )}
            <div className="card stat"><span>Packaging charges</span>
              <b>{money(data.packing)}</b>
              <small className="muted">Takeaway boxes and cups</small></div>
            <div className="card stat"><span>UPI · Cash</span>
              <b className="small-b">{money(data.upi)} · {money(data.cash)}</b></div>
          </div>
          <section className="card stack-sm" aria-label="Best performing dishes">
            <h2>Best performing dishes</h2>
            {!top.length && <p className="muted">No sales in this period yet.</p>}
            {top.map((d) => (
              <div key={d.id} className="bar-row" title={`${d.name}: ${d.qty} sold, ${money(d.revenue)}`}>
                <span>{d.name}</span>
                <span className="bar"><i style={{width: `${(d.qty / max) * 100}%`}} /></span>
                <b>{d.qty}</b>
              </div>
            ))}
          </section>
          <div className="table-box">
            <table>
              <thead>
                <tr><th>Dish</th><th className="num">Sold</th>
                  <th className="num">Revenue</th><th className="num">Share</th></tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td>{d.name}</td>
                    <td className="num">{d.qty}</td>
                    <td className="num">{money(d.revenue)}</td>
                    <td className="num">
                      {data.revenue ? `${(d.revenue * 100 / data.revenue).toFixed(1)}%` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
