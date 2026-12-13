import {useCallback, useEffect, useMemo, useState} from "react";
import {money} from "../api";
import {adminApi} from "./firebase";
import PageHead from "./ui";
import {Spinner} from "../components/Skeleton";
import {JAIN_RULE, JainTag} from "../components/Jain";

const NUMBERS = ["price", "discount", "prepMin", "serves"];
const BLANK = {name: "", category: "", price: null, discount: 0, prepMin: 5,
  serves: 1, available: true, jain: false, img: ""};

// One dish: edits in place, or creates a new dish when there's no id.
function DishForm({id, dish, sectionOff, onSaved}) {
  const [f, setF] = useState(dish);
  const [msg, setMsg] = useState("");
  const changed = JSON.stringify(f) !== JSON.stringify(dish);

  const set = (k) => (e) => {
    const v = e.target.type === "checkbox" ? e.target.checked
      : NUMBERS.includes(k) ? (e.target.value === "" ? null : +e.target.value)
      : e.target.value;
    setF({...f, [k]: v});
    setMsg("");
  };
  const save = async (e) => {
    e.preventDefault();
    try {
      await adminApi(id ? `/menu/${id}` : "/menu", id ? "PUT" : "POST", f);
      setMsg("Saved ✓");
      onSaved();
      if (!id) setF(dish);
    } catch (err) {
      setMsg(err.message);
    }
  };
  const remove = async () => {
    if (!window.confirm(`Remove ${f.name} from the menu?`)) return;
    await adminApi(`/menu/${id}`, "DELETE").then(onSaved, (e) => setMsg(e.message));
  };
  const off = Math.max(f.discount || 0, sectionOff || 0);

  return (
    <form className="dish-form" onSubmit={save}>
      <label className="wide">Dish name
        <input required maxLength={60} value={f.name} onChange={set("name")} />
      </label>
      {!id && (
        <label>Section
          <input required list="sections" value={f.category}
            onChange={set("category")} />
        </label>
      )}
      <label>Price ₹<input type="number" min="1" max="5000"
        value={f.price ?? ""} onChange={set("price")} /></label>
      <label>Discount %<input type="number" min="0" max="90"
        value={f.discount ?? 0} onChange={set("discount")} /></label>
      <label>Prep (min)<input type="number" min="1" max="60" required
        value={f.prepMin ?? ""} onChange={set("prepMin")} /></label>
      <label>Serves<input type="number" min="1" max="10" required
        value={f.serves ?? ""} onChange={set("serves")} /></label>
      <label className="wide"><span>Photo URL <span className="muted">(optional)</span></span>
        <input placeholder="/dishes/masala-dosa.jpg" value={f.img || ""}
          onChange={set("img")} /></label>
      <label className="switch-row wide jain-row">
        <span><b>Can be made Jain</b>
          <small className="muted">Customers can pick Regular or Jain ({JAIN_RULE.toLowerCase()}). Same price.</small></span>
        <input type="checkbox" role="switch" className="switch" checked={f.jain} onChange={set("jain")} />
      </label>
      <div className="dish-foot-row">
        <label className="check">
          <input type="checkbox" checked={f.available} onChange={set("available")} />
          On the menu
        </label>
        <span className="small grow">
          Customer pays <b>{f.price ? money(Math.round(f.price * (100 - off) / 100)) : "—"}</b>
          {off > 0 && ` (${off}% off)`}
        </span>
        {msg && <span className="small">{msg}</span>}
        {id && <button type="button" className="btn btn-ghost" onClick={remove}>Remove</button>}
        <button className="btn btn-primary" disabled={id && !changed}>
          {id ? "Save changes" : "Add dish"}
        </button>
      </div>
    </form>
  );
}

export default function MenuAdmin() {
  const [data, setData] = useState(null);
  const [cat, setCat] = useState("");
  const [sectionOff, setSectionOff] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(() => adminApi("/menu")
    .then(setData, (e) => setError(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);

  const sections = useMemo(() => [...new Set(Object.values(data?.menu || {})
    .map((d) => d.category))], [data]);
  const current = cat || sections[0];
  const discounts = data?.settings.sectionDiscounts || {};
  useEffect(() => setSectionOff(discounts[current] ?? ""),
    [current, data]); // eslint-disable-line react-hooks/exhaustive-deps

  const [sectionMsg, setSectionMsg] = useState("");
  const saveSection = (e) => {
    e.preventDefault();
    setSectionMsg("");
    adminApi("/settings", "POST", {sectionDiscounts:
      {...discounts, [current]: +sectionOff || 0}})
        .then(load)
        .then(() => setSectionMsg(+sectionOff
          ? `Saved ✓ ${current} is now ${+sectionOff}% off.`
          : `Saved ✓ No discount on ${current}.`),
        (err) => setError(err.message));
  };

  if (!data) return error ? <p className="error">{error}</p> : <Spinner />;
  const dishes = Object.entries(data.menu)
    .filter(([, d]) => d.category === current)
    .sort(([, a], [, b]) => a.sort - b.sort);

  return (
    <>
      <PageHead title="Menu & prices"
        sub={`${Object.keys(data.menu).length} dishes in ${sections.length} sections`} />
      {error && <p className="error">{error}</p>}
      <datalist id="sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
      <details className="card">
        <summary><b>+ Add a dish</b></summary>
        <DishForm dish={{...BLANK, category: current}} onSaved={load} />
      </details>
      <nav className="chips" aria-label="Sections">
        {sections.map((s) => (
          <button key={s} aria-pressed={s === current} onClick={() => {
            setCat(s);
            setSectionMsg("");
          }}>
            {s}
          </button>
        ))}
      </nav>
      <form className="card section-off" onSubmit={saveSection}>
        <label className="grow">Discount on all of {current} (%)
          <input type="number" min="0" max="90" placeholder="0" value={sectionOff}
            onChange={(e) => {
              setSectionOff(e.target.value);
              setSectionMsg("");
            }} />
        </label>
        <button className="btn btn-plum"
          disabled={(+sectionOff || 0) === (discounts[current] || 0)}>Save discount</button>
        <p className="small grow">{sectionMsg ||
          "Applies to every dish in this section. If a dish has its own discount, the bigger one is used."}</p>
      </form>
      {dishes.map(([id, d]) => (
        <details key={`${id}${JSON.stringify(d)}`} className="card">
          <summary className="row between">
            <b>{d.name}</b>
            <span className="row-tight small">
              {d.jain && <JainTag text="Jain" />}
              {d.discount > 0 && <span className="tag">{d.discount}% off</span>}
              {d.available === false && <span className="tag tag-red">Off the menu</span>}
              <b>{d.price ? money(d.price) : "No price"}</b>
            </span>
          </summary>
          <DishForm id={id} dish={{...BLANK, ...d}} sectionOff={discounts[current]}
            onSaved={load} />
        </details>
      ))}
    </>
  );
}
