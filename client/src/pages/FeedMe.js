import {useEffect, useRef, useState} from "react";
import {Link, useNavigate} from "react-router-dom";
import {api, money} from "../api";
import {cartKey, useCart} from "../cart";
import {Arrow, Plate, Repeat, Sparkle, Icon, P} from "../components/icons";
import Stepper from "../components/Stepper";

const BUDGETS = [300, 500, 800, 1200, 2000];
const FACES = 6; // people shown as faces before "+N"

// A swap's new dish goes where the old one was; kept lines keep their places.
const inPlace = (old, lines, at) => {
  const fresh = lines.filter((l) => !old.some((o, i) => i !== at && o.id === l.id));
  const kept = (o) => lines.find((l) => l.id === o.id);
  return old.flatMap((o, i) => i === at ? fresh : kept(o) ? [kept(o)] : []);
};

export default function FeedMe() {
  const navigate = useNavigate();
  const {change, jainMode, setJainMode} = useCart();
  const [budget, setBudget] = useState(500);
  const [people, setPeople] = useState(2);
  const [noCheese, setNoCheese] = useState(false);
  const [seed, setSeed] = useState(1);
  const [plan, setPlan] = useState(null);
  const [avoid, setAvoid] = useState([]); // dishes swapped out
  const [swapping, setSwapping] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  // Goes up with every new choice; an answer from an older round is ignored.
  const round = useRef(0);
  const choice = {budget, people, noCheese, jain: jainMode};

  // Build a fresh basket whenever a choice changes.
  useEffect(() => {
    const mine = ++round.current;
    setError("");
    setNotice("");
    setAvoid([]);
    // Several quick taps, such as on "+", ask once.
    const timer = setTimeout(() => api("/feedme", {budget, people, noCheese, jain: jainMode, seed}).then(
      (p) => mine === round.current && setPlan(p),
      (e) => mine === round.current && setError(e.message)), mine > 1 ? 300 : 0);
    return () => clearTimeout(timer);
  }, [budget, people, noCheese, jainMode, seed]);

  // Swap one dish: keep every other line and ask for something else.
  const swap = async (at) => {
    const out = plan.lines[at];
    const skip = [...avoid, out.id];
    const mine = round.current;
    setSwapping(out.id);
    setError("");
    setNotice("");
    try {
      const next = await api("/feedme", {...choice, seed: seed + skip.length, swap: out.id,
        avoid: skip, keep: plan.lines.filter((_, i) => i !== at).map(({id, qty}) => ({id, qty}))});
      if (mine !== round.current) return;
      setAvoid(skip);
      setPlan({...next, lines: inPlace(plan.lines, next.lines, at)});
      if (next.lines.some((l) => l.id === out.id)) {
        setNotice(`Nothing else fits your budget, so ${out.name} stays.`);
      }
    } catch (e) {
      if (mine === round.current) setError(e.message);
    } finally {
      setSwapping(null);
    }
  };

  const addAll = () => {
    for (const l of plan.lines) change(cartKey(l.id, jainMode), l.qty);
    navigate("/checkout");
  };
  const dishes = plan?.lines.reduce((n, l) => n + l.qty, 0) || 0;
  const short = dishes > 0 && plan.fed < people;
  const spent = plan ? Math.min(100, Math.round(plan.total / budget * 100)) : 0;
  const count = `${dishes} dish${dishes === 1 ? "" : "es"}`;

  return (
    <main className="wrap feed">
      <header className="feed-head">
        <span className="feed-tag"><Sparkle size={14} /> Feed me</span>
        <h1>Dinner for the group, sorted</h1>
        <p>Set your budget and how many are eating. We'll build a basket from what you
          love. Swap anything you like.</p>
      </header>

      <div className="feed-grid">
        <section className="co-card feed-controls" aria-label="Your choices">
          <div className="feed-step">
            <span className="feed-label">Who's eating</span>
            <div className="feed-people">
              <span className="faces" aria-hidden="true">
                {Array.from({length: Math.min(people, FACES)}, (_, i) => (
                  <span key={i} className="face">{i + 1}</span>
                ))}
                {people > FACES && <span className="face more">+{people - FACES}</span>}
              </span>
              <Stepper name="person" qty={people} className="stepper big"
                onChange={(by) => setPeople((n) => Math.min(20, Math.max(1, n + by)))} />
            </div>
          </div>

          <fieldset className="feed-step">
            <legend className="feed-label">Budget</legend>
            <div className="budget-grid">
              {BUDGETS.map((b) => (
                <button key={b} type="button" aria-pressed={budget === b}
                  onClick={() => setBudget(b)}>{money(b)}</button>
              ))}
            </div>
            <small className="muted">About {money(Math.floor(budget / people))} for each person</small>
          </fieldset>

          <fieldset className="feed-step">
            <legend className="feed-label">Preferences</legend>
            <div className="prefs">
              <button type="button" className="pref" aria-pressed={noCheese}
                onClick={() => setNoCheese((v) => !v)}>
                {noCheese && <Icon d={P.check} size={14} />}No cheese
              </button>
              <button type="button" className="pref" aria-pressed={jainMode}
                onClick={() => setJainMode(!jainMode)}>
                {jainMode && <Icon d={P.check} size={14} />}Jain only
              </button>
            </div>
          </fieldset>
        </section>

        <section className="co-bill feed-plan" aria-live="polite" aria-label="Suggested basket">
          <div className="feed-plan-head">
            <h2>Your basket for {people}</h2>
            {plan && <span className="muted small">{plan.pastOrders
              ? `From your ${plan.pastOrders} past order${plan.pastOrders > 1 ? "s" : ""}`
              : "Our crowd favourites"}</span>}
          </div>

          {dishes > 0 && (
            <div className="feed-meter">
              <span className="meter" role="img" aria-label={`${money(plan.total)} of ${money(budget)} used`}>
                <i style={{width: `${spent}%`}} />
              </span>
              <span className="meter-text">
                <span><b>{money(plan.total)}</b> of {money(budget)}</span>
                <span>{plan.left > 0 ? `${money(plan.left)} to spare` : "Right on budget"}</span>
              </span>
            </div>
          )}
          {error && <p className="error">{error}</p>}
          {notice && <p className="note small">{notice}</p>}

          <div className="feed-lines">
            {plan?.lines.map((l, i) => (
              <div key={l.id} className="feed-line">
                <span className="co-thumb">{l.img ? <img src={l.img} alt="" /> : <Plate size={44} />}</span>
                <span className="feed-line-text">
                  <b>{l.qty > 1 && `${l.qty} × `}{l.name}</b>
                  <span className={`why why-${l.kind}`}>{l.side ? `To share · ${l.why}` : l.why}</span>
                </span>
                <span className="feed-line-end">
                  <button type="button" className="swap" onClick={() => swap(i)}
                    disabled={swapping != null} aria-label={`Swap ${l.name} for something else`}>
                    <Repeat size={14} /><span>{swapping === l.id ? "Swapping…" : "Swap"}</span>
                  </button>
                  <b className="co-amount">{money(l.qty * l.price)}</b>
                </span>
              </div>
            ))}
            {plan && !dishes && <p className="muted">Nothing fits that budget yet. Try a bigger one.</p>}
          </div>
          {short && (
            <p className="note small">{money(budget)} is tight for {people} people, so this
              feeds {plan.fed}. Pick a bigger budget for one dish each.</p>
          )}

          {plan && (
            <>
              <p className="row between feed-total"><span>Total</span><span>{money(plan.total)}</span></p>
              <button className="btn btn-primary block feed-cta" onClick={addAll} disabled={!dishes}>
                Add {count} &amp; checkout <Arrow />
              </button>
              <div className="feed-links">
                <button type="button" onClick={() => setSeed((s) => s + 1)}>
                  <Repeat size={16} /> Shuffle everything
                </button>
                <Link to="/menu"><Icon d={P.pen} size={16} /> Pick from the menu</Link>
              </div>
            </>
          )}
        </section>
      </div>

      {dishes > 0 && (
        <div className="co-sticky">
          <span>
            <small>{count}</small>
            <b>{money(plan.total)}</b>
          </span>
          <button className="btn btn-primary" onClick={addAll}>Add all &amp; checkout <Arrow /></button>
        </div>
      )}
    </main>
  );
}
