import {useEffect, useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {api, hasAccount, money} from "../api";
import {useCart} from "../cart";
import {Repeat, Sparkle} from "../components/icons";
import Stepper from "../components/Stepper";

const BUDGETS = [300, 500, 800, 1200, 2000];

export default function FeedMe() {
  const navigate = useNavigate();
  const {change} = useCart();
  const [budget, setBudget] = useState(500);
  const [people, setPeople] = useState(2);
  const [noCheese, setNoCheese] = useState(false);
  const [seed, setSeed] = useState(1);
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");

  // Rebuild the basket whenever a choice changes.
  useEffect(() => {
    let live = true;
    setError("");
    api("/feedme", {budget, people, noCheese, seed}).then(
      (p) => live && setPlan(p), (e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [budget, people, noCheese, seed]);

  const addAll = () => {
    for (const l of plan.lines) change(l.id, l.qty);
    navigate("/checkout");
  };
  const short = plan && plan.fed < people;

  return (
    <main className="wrap feed">
      <div className="feed-head">
        <span className="feed-icon"><Sparkle /></span>
        <div>
          <h1>Feed me</h1>
          <p className="muted">Set a budget and how many of you are eating. We'll fill a
            basket for you, and you can change anything before you order.</p>
        </div>
      </div>

      <div className="feed-grid">
        <section className="co-card" aria-label="Your choices">
          <fieldset>
            <legend>Budget</legend>
            <div className="chips wrap-chips">
              {BUDGETS.map((b) => (
                <button key={b} type="button" aria-pressed={budget === b}
                  onClick={() => setBudget(b)}>{money(b)}</button>
              ))}
            </div>
          </fieldset>
          <div className="feed-row">
            <span className="feed-label">How many people?</span>
            <Stepper name="person" qty={people} className="stepper light"
              onChange={(by) => setPeople((n) => Math.min(20, Math.max(1, n + by)))} />
          </div>
          <label className="feed-row feed-check">
            <span className="feed-label">No cheese</span>
            <input type="checkbox" checked={noCheese} onChange={(e) => setNoCheese(e.target.checked)} />
          </label>
        </section>

        <section className="co-bill feed-plan" aria-live="polite" aria-label="Suggested basket">
          <div className="co-title">
            <h2>Your basket for {people}</h2>
            <span className="muted small">{!plan ? "" : plan.pastOrders
              ? `Based on your ${plan.pastOrders} past order${plan.pastOrders > 1 ? "s" : ""}`
              : hasAccount() ? "Picked from our favourites" : "Our crowd favourites"}</span>
          </div>
          {error && <p className="error">{error}</p>}
          {plan?.lines.map((l) => (
            <div key={l.id} className="feed-line">
              <span><b>{l.qty} × {l.name}</b><small>{l.why}</small></span>
              <b>{money(l.qty * l.price)}</b>
            </div>
          ))}
          {plan && !plan.lines.length && <p className="muted">Nothing fits that budget yet. Try a bigger one.</p>}
          {short && plan.lines.length > 0 && (
            <p className="note small">{money(budget)} is tight for {people} people, so this feeds
              {" "}{plan.fed}. Try a bigger budget for one dish each.</p>
          )}
          {plan && (
            <>
              <p className="row between muted"><span>Left in budget</span><span>{money(plan.left)}</span></p>
              <p className="row between total"><span>Total</span><span>{money(plan.total)}</span></p>
              <button className="btn btn-primary block" onClick={addAll} disabled={!plan.lines.length}>
                Add all &amp; checkout
              </button>
              <div className="row between">
                <button className="btn btn-outline" onClick={() => setSeed((s) => s + 1)}>
                  <Repeat size={16} />&nbsp;Something different
                </button>
                <Link to="/menu" className="see-all">Pick myself</Link>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
