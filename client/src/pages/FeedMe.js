import {useEffect, useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {api, money} from "../api";
import {cartKey, useCart} from "../cart";
import {JainTag} from "../components/Jain";
import {Arrow, Plate, People, Repeat, Sparkle} from "../components/icons";
import Stepper from "../components/Stepper";

const BUDGETS = [300, 500, 800, 1200, 2000];

export default function FeedMe() {
  const navigate = useNavigate();
  const {change, jainMode} = useCart();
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
    api("/feedme", {budget, people, noCheese, jain: jainMode, seed}).then(
      (p) => live && setPlan(p), (e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [budget, people, noCheese, jainMode, seed]);

  const addAll = () => {
    for (const l of plan.lines) change(cartKey(l.id, jainMode), l.qty);
    navigate("/checkout");
  };
  const short = plan && plan.lines.length > 0 && plan.fed < people;

  return (
    <main className="wrap feed">
      <header className="feed-hero">
        <span className="feed-icon"><Sparkle size={28} /></span>
        <div>
          <h1>Feed me</h1>
          <p>Tell us your budget and how many of you are eating. We'll fill the
            basket, and you can change anything before you order.</p>
        </div>
        <span className="feed-hero-art" aria-hidden="true"><Plate size={150} /></span>
      </header>

      <div className="feed-grid">
        <section className="co-card feed-controls" aria-label="Your choices">
          <fieldset>
            <legend className="feed-label">Your budget</legend>
            <div className="budget-grid">
              {BUDGETS.map((b) => (
                <button key={b} type="button" aria-pressed={budget === b}
                  onClick={() => setBudget(b)}>{money(b)}</button>
              ))}
            </div>
            <small className="muted">About {money(Math.floor(budget / people))} for each person</small>
          </fieldset>

          <div className="feed-row">
            <span className="feed-label row-tight"><People />How many people?</span>
            <Stepper name="person" qty={people} className="stepper big"
              onChange={(by) => setPeople((n) => Math.min(20, Math.max(1, n + by)))} />
          </div>

          <label className="feed-row switch-row">
            <span><span className="feed-label">No cheese</span>
              <small className="muted">Leave out every cheese dish</small></span>
            <input type="checkbox" role="switch" className="switch" checked={noCheese}
              onChange={(e) => setNoCheese(e.target.checked)} />
          </label>
        </section>

        <section className="co-bill feed-plan" aria-live="polite" aria-label="Suggested basket">
          <div className="feed-plan-head">
            <h2>Your basket for {people}</h2>
            {plan && <span className="muted small">{plan.pastOrders
              ? `Based on your ${plan.pastOrders} past order${plan.pastOrders > 1 ? "s" : ""}`
              : "Our crowd favourites"}</span>}
          </div>
          {error && <p className="error">{error}</p>}

          <div className="feed-lines">
            {plan?.lines.map((l) => (
              <div key={l.id} className="feed-line">
                <span className="co-thumb">{l.img ? <img src={l.img} alt="" /> : <Plate size={44} />}</span>
                <span className="feed-line-text">
                  <b>{l.qty} × {l.name}</b>
                  {jainMode && <JainTag text="Jain" />}
                  <span className={`why why-${l.kind}`}>{l.why}</span>
                </span>
                <b className="co-amount">{money(l.qty * l.price)}</b>
              </div>
            ))}
            {plan && !plan.lines.length && <p className="muted">Nothing fits that budget yet. Try a bigger one.</p>}
          </div>
          {short && (
            <p className="note small">{money(budget)} is tight for {people} people, so this
              feeds {plan.fed}. Pick a bigger budget for one dish each.</p>
          )}

          {plan && (
            <>
              <div className="feed-sums">
                <p className="row between muted"><span>Left in budget</span><span>{money(plan.left)}</span></p>
                <p className="row between total"><span>Total</span><span>{money(plan.total)}</span></p>
              </div>
              <button className="btn btn-primary block" onClick={addAll} disabled={!plan.lines.length}>
                Add all &amp; checkout <Arrow />
              </button>
              <div className="feed-actions">
                <button className="btn btn-outline" onClick={() => setSeed((s) => s + 1)}>
                  <Repeat size={16} /> Something different
                </button>
                <Link to="/menu" className="btn btn-outline">Pick myself</Link>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
