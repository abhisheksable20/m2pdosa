import {Link, NavLink} from "react-router-dom";
import {useCart} from "../cart";

const TABS = [["/", "Home"], ["/menu", "Menu"], ["/my-orders", "My orders"]];

export default function Header() {
  const {count} = useCart();
  return (
    <header className="site-header">
      <div className="wrap header-row">
        <Link to="/" className="brand">
          <img src="/logo.png" alt="" width="48" height="48" />
          <span>Mumbai 2 Pune Dosa</span>
        </Link>
        <Link to={count ? "/checkout" : "/menu"} className="btn btn-plum">
          Cart · {count}
        </Link>
        <nav className="tabs" aria-label="Main">
          {TABS.map(([to, label]) => (
            <NavLink key={to} to={to} end>{label}</NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
