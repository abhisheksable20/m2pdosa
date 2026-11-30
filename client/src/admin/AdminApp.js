import {useEffect, useState} from "react";
import {NavLink, Route, Routes} from "react-router-dom";
import {onAuthStateChanged, signInWithEmailAndPassword, signOut}
  from "firebase/auth";
import {auth} from "./firebase";
import LiveOrders from "./LiveOrders";
import MenuAdmin from "./MenuAdmin";
import HomeSetup from "./HomeSetup";
import Payments from "./Payments";
import Customers from "./Customers";
import Reports from "./Reports";

const TABS = [
  ["", "Live orders"], ["menu", "Menu & prices"], ["home", "Home page"],
  ["payments", "Orders & payments"], ["customers", "Customers"],
  ["reports", "Reports"],
];

const isAdmin = async (u) => (await u.getIdTokenResult()).claims.admin === true;

function Login() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    setBusy(true);
    setError("");
    try {
      const {user} = await signInWithEmailAndPassword(
        auth, f.get("email"), f.get("password"));
      if (await isAdmin(user)) return; // AdminApp shows the panel.
      await signOut(auth);
      setError("This account isn't an admin yet.");
    } catch {
      setError("Wrong email or password.");
    }
    setBusy(false);
  };
  return (
    <main className="admin-login">
      <form className="card stack-sm" onSubmit={submit}>
        <img src="/logo.png" alt="" width="72" height="72" />
        <h1>Admin panel</h1>
        <label>Email<input name="email" type="email" required
          autoComplete="username" /></label>
        <label>Password<input name="password" type="password" required
          autoComplete="current-password" /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-primary block" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}

export default function AdminApp() {
  const [user, setUser] = useState(); // undefined while checking

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (u && !(await isAdmin(u))) {
      await signOut(auth); // Fires this listener again with null.
      return;
    }
    setUser(u);
  }), []);

  if (user === undefined) return <main className="wrap"><p>Loading…</p></main>;
  if (!user) return <Login />;

  return (
    <>
      <header className="admin-bar">
        <div className="wrap">
          <div className="row between">
            <b className="brand-sm">M2P Dosa <span>Admin</span></b>
            <button className="link" onClick={() => signOut(auth)}>Sign out</button>
          </div>
          <nav className="admin-tabs" aria-label="Admin">
            {TABS.map(([to, label]) => (
              <NavLink key={to} to={`/admin/${to}`} end>{label}</NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="wrap stack">
        <Routes>
          <Route index element={<LiveOrders />} />
          <Route path="menu" element={<MenuAdmin />} />
          <Route path="home" element={<HomeSetup />} />
          <Route path="payments" element={<Payments />} />
          <Route path="customers" element={<Customers />} />
          <Route path="reports" element={<Reports />} />
        </Routes>
      </main>
    </>
  );
}
