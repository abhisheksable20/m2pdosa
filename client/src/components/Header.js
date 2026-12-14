import {Link, NavLink, useLocation} from "react-router-dom";
import {useCart} from "../cart";
import {Icon, P} from "./icons";

const TABS = [["/", "Home"], ["/menu", "Menu"], ["/my-orders", "My orders"]];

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
            <Icon d={P.basket} size={26} />
            {count > 0 && <span className="badge">{count}</span>}
          </Link>
        )}
      </div>
    </header>
  );
}
