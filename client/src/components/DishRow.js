import {money} from "../api";
import {useDish} from "../cart";
import {Leaf, Plate, Star} from "./icons";
import Stepper from "./Stepper";

export const prepText = (i) =>
  `${i.prepMin} min${i.serves > 1 ? ` · serves ${i.serves}` : ""}`;

export const off = (i) => i.price && i.finalPrice < i.price ?
  Math.round((1 - i.finalPrice / i.price) * 100) : 0;

// One dish on the menu: details on the left, photo and Add on the right.
// onOpen(quick): the details sheet, or just the Regular/Jain choice.
export default function DishRow({item, best, onOpen}) {
  const {ask, qty, change} = useDish(item);
  const {rating} = item;
  return (
    <article className="dish-row">
      <div className="dish-info">
        {best && <span className="dish-best"><Star />Bestseller</span>}
        <h3><button className="dish-name" onClick={() => onOpen(false)} aria-haspopup="dialog">{item.name}</button></h3>
        <span className="dish-price">
          <b>{item.price == null ? "Ask at counter" : money(item.finalPrice)}</b>
          {off(item) > 0 && <><s>{money(item.price)}</s><em>{off(item)}% off</em></>}
          {rating?.count > 0 && (
            <span className="dish-rate" aria-label={`Rated ${rating.avg.toFixed(1)} by ${rating.count}`}>
              <Star />{rating.avg.toFixed(1)}<small>({rating.count})</small>
            </span>
          )}
        </span>
        {item.desc && <p className="dish-desc">{item.desc}</p>}
        <span className="dish-meta">
          {prepText(item)}
          {ask && <> · <span className="dish-jain"><Leaf size={12} />Jain option</span></>}
        </span>
      </div>
      <div className="dish-pic">
        <span className="dish-photo">
          {item.img ? <img src={item.img} alt="" loading="lazy" /> : <Plate size={86} />}
        </span>
        {!item.available ? (
          item.price != null && <span className="dish-add sold">Sold out</span>
        ) : ask ? (
          <button className={`dish-add ${qty ? "in" : ""}`} aria-haspopup="dialog"
            aria-label={`Add ${item.name}, regular or Jain`} onClick={() => onOpen(true)}>
            {qty ? `${qty} added +` : "ADD +"}
          </button>
        ) : qty ? (
          <Stepper name={item.name} qty={qty} className="dish-add stepper"
            onChange={change} />
        ) : (
          <button className="dish-add" aria-label={`Add ${item.name}`}
            onClick={() => change(1)}>ADD +</button>
        )}
      </div>
    </article>
  );
}
