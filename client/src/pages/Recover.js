import {useState} from "react";
import {Link} from "react-router-dom";
import {api, store} from "../api";
import KeyCard from "../components/KeyCard";

export default function Recover() {
  const [typed, setTyped] = useState("");
  const [newKey, setNewKey] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api("/recover", {recoveryKey: typed});
      store.set("hasAccount", "1");
      setNewKey(res.recoveryKey);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  if (newKey) {
    return (
      <main className="wrap narrow stack">
        <h1>Welcome back!</h1>
        <p>Your orders are back. For safety, we've signed you out on every
          other device.</p>
        <KeyCard recoveryKey={newKey} title="Your new recovery key">
          <p>Your old key is now used up. Save this new one.</p>
        </KeyCard>
        <Link to="/my-orders" className="btn btn-primary">Go to my orders</Link>
      </main>
    );
  }

  return (
    <main className="wrap narrow stack">
      <h1>Get my account back</h1>
      <p>New phone or cleared your browser? Enter the recovery key you saved
        after your first order.</p>
      <form className="card stack-sm" onSubmit={submit}>
        <label>Recovery key
          <input className="mono" required autoComplete="off" spellCheck={false}
            placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" value={typed}
            onChange={(e) => setTyped(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary block" disabled={busy}>
          {busy ? "Checking…" : "Recover my account"}
        </button>
      </form>
      <p className="note">Don't have a key? We can't find your old orders
        without it, but you can still order as normal.</p>
    </main>
  );
}
