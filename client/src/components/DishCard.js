import {money} from "../api";
import {useCart} from "../cart";
import {Clock} from "./icons";

export default function DishCard({item, best}) {
  const {cart, change} = useCart();
  const qty = cart[item.id] || 0;
  return (
    <article className="card dish">
      {item.img
        ? <img src={item.img} alt={item.name} loading="lazy" />
        : <div className="photo-empty" aria-hidden="true" />}
      <div className="dish-head">
        <h3>{item.name}</h3>
        {best && <span className="tag">Best seller</span>}
      </div>
      <p className="muted small prep">
        <Clock size={14} />{item.prepMin} min{item.serves > 1 && ` · serves ${item.serves}`}
      </p>
      <div className="dish-foot">
        <span className="price">
          {item.price == null ? "—" : money(item.finalPrice)}
          {item.finalPrice < item.price && <s>{money(item.price)}</s>}
        </span>
        {!item.available ? (
          <span className="muted small">
            {item.price == null ? "Ask at counter" : "Sold out"}
          </span>
        ) : qty ? (
          <span className="stepper">
            <button aria-label={`Remove one ${item.name}`}
              onClick={() => change(item.id, -1)}>−</button>
            <b>{qty}</b>
            <button aria-label={`Add one ${item.name}`}
              onClick={() => change(item.id, 1)}>+</button>
          </span>
        ) : (
          <button className="btn btn-plum" onClick={() => change(item.id, 1)}>
            Add +
          </button>
        )}
      </div>
    </article>
  );
}
