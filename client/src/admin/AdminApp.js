import {useEffect, useState} from "react";
import {NavLink, Route, Routes} from "react-router-dom";
import {onAuthStateChanged, signInWithEmailAndPassword, signOut}
  from "firebase/auth";
import {Icon, NAV_ICONS} from "../components/icons";
import {auth} from "./firebase";
import LiveOrders from "./LiveOrders";
import TakeOrder from "./TakeOrder";
import MenuAdmin from "./MenuAdmin";
import HomeSetup from "./HomeSetup";
import Payments from "./Payments";
import Customers from "./Customers";
import Reports from "./Reports";
import {Spinner} from "../components/Skeleton";

const TABS = [
  ["", "Live orders", "orders"], ["new", "Take order", "take"],
  ["menu", "Menu & prices", "menu"],
  ["home", "Home page", "home"], ["payments", "Orders & payments", "payments"],
  ["customers", "Customers", "customers"], ["reports", "Reports", "reports"],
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
      <form className="login-card" onSubmit={submit}>
        <img src="/logo.png" alt="" width="76" height="76" />
        <div className="center">
          <h1>Kitchen admin</h1>
          <p className="muted">Mumbai 2 Pune Dosa</p>
        </div>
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

  if (user === undefined) return <main className="wrap"><Spinner /></main>;
  if (!user) return <Login />;

  return (
    <div className="admin">
      <aside className="a-side">
        <div className="a-brand">
          <img src="/logo.png" alt="" width="40" height="40" />
          <span>M2P Dosa<small>Kitchen admin</small></span>
        </div>
        <nav className="a-nav" aria-label="Admin">
          {TABS.map(([to, label, icon]) => (
            <NavLink key={to} to={`/admin/${to}`} end>
              <Icon d={NAV_ICONS[icon]} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="a-user">
          <span className="avatar" aria-hidden="true">{user.email[0].toUpperCase()}</span>
          <span className="a-email">{user.email}</span>
          <button className="a-out" aria-label="Sign out" title="Sign out"
            onClick={() => signOut(auth)}><Icon d={NAV_ICONS.out} /></button>
        </div>
      </aside>
      <main className="a-main">
        <Routes>
          <Route index element={<LiveOrders />} />
          <Route path="new" element={<TakeOrder />} />
          <Route path="menu" element={<MenuAdmin />} />
          <Route path="home" element={<HomeSetup />} />
          <Route path="payments" element={<Payments />} />
          <Route path="customers" element={<Customers />} />
          <Route path="reports" element={<Reports />} />
        </Routes>
      </main>
    </div>
  );
}
