import {useEffect, useState} from "react";
import {adminApi} from "./firebase";
import PageHead from "./ui";
import {Spinner} from "../components/Skeleton";

export default function HomeSetup() {
  const [menu, setMenu] = useState(null);
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    adminApi("/menu").then(({menu, settings}) => {
      setMenu(Object.entries(menu).filter(([, d]) => d.price != null)
        .sort(([, a], [, b]) => a.name.localeCompare(b.name)));
      setForm({promotedId: settings.promotedId || null,
        bestIds: settings.bestIds || [], tawas: settings.tawas || 1});
    }, (e) => setMsg(e.message));
  }, []);

  if (!form) return msg ? <p className="error">{msg}</p> : <Spinner />;
  const name = (id) => menu.find(([i]) => i === id)?.[1].name || id;
  const update = (patch) => {
    setForm({...form, ...patch});
    setMsg("");
  };
  const save = () => adminApi("/settings", "POST", form)
    .then(() => setMsg("Saved ✓"), (e) => setMsg(e.message));

  return (
    <>
      <PageHead title="Home page" sub="What customers see first, and how the kitchen runs.">
        <button className="btn btn-primary" onClick={save}>Publish changes</button>
      </PageHead>
      <section className="card stack-sm">
        <h2>Promoted dish</h2>
        <select value={form.promotedId || ""}
          onChange={(e) => update({promotedId: e.target.value || null})}>
          <option value="">None</option>
          {menu.map(([id, d]) => <option key={id} value={id}>{d.name}</option>)}
        </select>
      </section>

      <section className="card stack-sm">
        <h2>Best sellers <span className="muted small">(up to 8, in this order)</span></h2>
        <div className="row">
          {form.bestIds.map((id) => (
            <span key={id} className="pill">
              {name(id)}
              <button aria-label={`Remove ${name(id)}`} onClick={() =>
                update({bestIds: form.bestIds.filter((x) => x !== id)})}>×</button>
            </span>
          ))}
        </div>
        {form.bestIds.length < 8 && (
          <select value="" aria-label="Add a best seller" onChange={(e) =>
            update({bestIds: [...form.bestIds, e.target.value]})}>
            <option value="">+ Add a dish…</option>
            {menu.filter(([id]) => !form.bestIds.includes(id))
              .map(([id, d]) => <option key={id} value={id}>{d.name}</option>)}
          </select>
        )}
      </section>

      <section className="card stack-sm">
        <h2>Kitchen</h2>
        <label>Tawas cooking at the same time (used for wait times)
          <input type="number" min="1" max="20" value={form.tawas}
            onChange={(e) => update({tawas: +e.target.value})} />
        </label>
      </section>

      <div className="row">
        <button className="btn btn-primary" onClick={save}>Publish changes</button>
        {msg && <span>{msg}</span>}
      </div>
    </>
  );
}
