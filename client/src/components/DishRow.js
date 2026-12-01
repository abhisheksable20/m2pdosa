import {money} from "../api";
import {useCart} from "../cart";
import {Clock, Plate, Star} from "./icons";
import Stepper from "./Stepper";

export const prepText = (i) =>
  `${i.prepMin} min${i.serves > 1 ? ` · serves ${i.serves}` : ""}`;

export const off = (i) => i.price && i.finalPrice < i.price ?
  Math.round((1 - i.finalPrice / i.price) * 100) : 0;

export const RatingChip = ({rating}) => (
  <span className="rating-chip"><Star />{rating.avg.toFixed(1)}</span>
);

// One dish on the menu: details on the left, photo and Add on the right.
export default function DishRow({item, best, onOpen}) {
  const {cart, change} = useCart();
  const qty = cart[item.id] || 0;
  const {rating} = item;
  return (
    <article className="dish-row">
      <div className="dish-info">
        {best && <span className="tag">Best seller</span>}
        <h3><button className="dish-name" onClick={onOpen}>{item.name}</button></h3>
        {rating?.count > 0 && (
          <span className="muted small row-tight">
            <RatingChip rating={rating} />{rating.count} rating{rating.count > 1 ? "s" : ""}
          </span>
        )}
        <span className="muted small prep"><Clock size={14} />{prepText(item)}</span>
        <span className="dish-price">
          <b>{item.price == null ? "Ask at counter" : money(item.finalPrice)}</b>
          {off(item) > 0 && <><s>{money(item.price)}</s><em>{off(item)}% off</em></>}
        </span>
      </div>
      <div className="dish-pic">
        <button className="dish-photo" onClick={onOpen} aria-label={`More about ${item.name}`}>
          {item.img ? <img src={item.img} alt="" loading="lazy" /> : <Plate size={86} />}
        </button>
        {!item.available ? (
          item.price != null && <span className="dish-add sold">Sold out</span>
        ) : qty ? (
          <Stepper name={item.name} qty={qty} className="dish-add stepper"
            onChange={(by) => change(item.id, by)} />
        ) : (
          <button className="dish-add" aria-label={`Add ${item.name}`}
            onClick={() => change(item.id, 1)}>ADD +</button>
        )}
      </div>
    </article>
  );
}
