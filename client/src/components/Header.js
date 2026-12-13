import {Link, NavLink, useLocation} from "react-router-dom";
import {useCart} from "../cart";

const TABS = [["/", "Home"], ["/menu", "Menu"], ["/my-orders", "My orders"]];

const Basket = () => (
  <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6Z" />
    <path d="M7 10V9a5 5 0 0 1 10 0v1" />
    <path d="M8 13v4M12 13v4M16 13v4" />
  </svg>
);

export default function Header() {
  const {count} = useCart();
  const {pathname} = useLocation();
  return (
    <header className="site-header">
      <div className="wrap header-row">
        <Link to="/" className="brand">
          <img src="/logo.png" alt="" width="48" height="48" />
          <span>Mumbai 2 Pune Dosa<small>Fusion Dosa's & Frankie's</small></span>
        </Link>
        <nav className="tabs" aria-label="Main">
          {TABS.map(([to, label]) => (
            <NavLink key={to} to={to} end>{label}</NavLink>
          ))}
        </nav>
        {/* In the navbar on desktop; floats bottom-right on phones. */}
        {pathname !== "/checkout" && !(pathname.startsWith("/order/") && !count) && (
          <Link to={count ? "/checkout" : "/menu"}
            className={`cart-btn ${pathname === "/menu" && count ? "has-bar" : ""}`}
            aria-label={`Cart, ${count} item${count === 1 ? "" : "s"}`}>
            <Basket />
            {count > 0 && <span className="badge">{count}</span>}
          </Link>
        )}
      </div>
    </header>
  );
}
