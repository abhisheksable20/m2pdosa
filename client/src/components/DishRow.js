import {money} from "../api";
import {useDish} from "../cart";
import {Clock, Plate, Star} from "./icons";
import {JainTag} from "./Jain";
import Stepper from "./Stepper";

export const prepText = (i) =>
  `${i.prepMin} min${i.serves > 1 ? ` · serves ${i.serves}` : ""}`;

export const off = (i) => i.price && i.finalPrice < i.price ?
  Math.round((1 - i.finalPrice / i.price) * 100) : 0;

export const RatingChip = ({rating}) => (
  <span className="rating-chip"><Star />{rating.avg.toFixed(1)}</span>
);

// One dish on the menu: details on the left, photo and Add on the right.
// onOpen(quick): the details sheet, or just the Regular/Jain choice.
export default function DishRow({item, best, onOpen}) {
  const {ask, qty, change} = useDish(item);
  const {rating} = item;
  return (
    <article className="dish-row">
      <div className="dish-info">
        {best && <span className="tag">Best seller</span>}
        <h3><button className="dish-name" onClick={() => onOpen(false)} aria-haspopup="dialog">{item.name}</button></h3>
        {rating?.count > 0 && (
          <span className="muted small row-tight">
            <RatingChip rating={rating} />{rating.count} rating{rating.count > 1 ? "s" : ""}
          </span>
        )}
        {ask && <JainTag />}
        <span className="muted small prep"><Clock size={14} />{prepText(item)}</span>
        <span className="dish-price">
          <b>{item.price == null ? "Ask at counter" : money(item.finalPrice)}</b>
          {off(item) > 0 && <><s>{money(item.price)}</s><em>{off(item)}% off</em></>}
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
