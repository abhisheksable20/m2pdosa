import {Link} from "react-router-dom";
import {loadMenu, money, useLoad} from "../api";
import {cartLines, useCart} from "../cart";
import {Arrow} from "./icons";

// "View basket" bar fixed to the bottom of the screen while the basket has
// something in it. wait: minutes until the basket would be ready, if known.
export default function BasketBar({wait, className = ""}) {
  const {cart} = useCart();
  const menu = useLoad(loadMenu).data;
  const {lines, total} = cartLines(cart, menu?.items || []);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  if (!count) return null;
  return (
    <Link to="/checkout" className={`basket-bar ${className}`}>
      <span>
        <b>{count} item{count > 1 ? "s" : ""} · {money(total)}</b>
        {wait != null && <small>Ready in about {wait} min</small>}
      </span>
      <span className="basket-go">View basket <Arrow /></span>
    </Link>
  );
}
