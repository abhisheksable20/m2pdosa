import {Link} from "react-router-dom";
import {loadMenu, money, useLoad} from "../api";
import {cartLines, readyIn, useCart} from "../cart";
import {Arrow} from "./icons";

// "View basket" bar fixed to the bottom of the screen while the basket has
// something in it. kitchen, if given, adds when the basket would be ready.
export default function BasketBar({kitchen, className = ""}) {
  const {cart, count: inCart} = useCart();
  // An empty basket needs no menu.
  const menu = useLoad(() => inCart ? loadMenu() : Promise.resolve(null), [inCart > 0]).data;
  const {lines, total} = cartLines(cart, menu?.items || []);
  const count = lines.reduce((n, l) => n + l.qty, 0);
  if (!count) return null;
  const wait = readyIn(lines, kitchen);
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
