import {useEffect, useRef, useState} from "react";
import {money} from "../api";
import {useCart} from "../cart";
import {Clock, Close, Plate, Star} from "./icons";
import {off, prepText} from "./DishRow";
import Stepper from "./Stepper";

// Slide-up details for one dish: photo, rating breakdown and Add to basket.
export default function DishSheet({item, best, myStars, onClose}) {
  const ref = useRef(null);
  const {change} = useCart();
  const [qty, setQty] = useState(1);

  // No close() on cleanup: it fires onClose, and React's dev mode runs this
  // effect twice, which shut the sheet at once. Unmounting removes it anyway.
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  const add = () => {
    change(item.id, qty);
    onClose();
  };
  const {rating} = item;
  const top = Math.max(1, ...rating.dist);

  return (
    <dialog ref={ref} className="sheet" aria-label={item.name} onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-photo">
        {item.img ? <img src={item.img} alt={item.name} /> : <Plate size={220} />}
        <button className="sheet-close" aria-label="Close" onClick={onClose}><Close /></button>
        {best && <span className="tag">Best seller</span>}
      </div>
      <div className="sheet-body">
        <h2>{item.name}</h2>
        <p className="muted small prep"><Clock size={14} />{prepText(item)} · {item.category}</p>

        <section className="card stack-sm" aria-label="Ratings">
          <h3>Ratings</h3>
          {rating.count ? (
            <div className="rating-box">
              <div className="rating-big">
                <b>{rating.avg.toFixed(1)}</b>
                <span className="stars" role="img" aria-label={`${rating.avg} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span key={n} className={n <= Math.round(rating.avg) ? "on" : ""}><Star size={15} /></span>
                  ))}
                </span>
                <span className="muted small">{rating.count} ratings</span>
              </div>
              <div className="rating-bars">
                {[5, 4, 3, 2, 1].map((n) => (
                  <div key={n} className="rbar">
                    <span>{n}★</span>
                    <span className="rtrack"><i style={{width: `${rating.dist[n - 1] / top * 100}%`}} /></span>
                    <span>{rating.dist[n - 1]}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : <p className="muted">No ratings yet. Order it and be the first to rate it.</p>}
          {myStars > 0 && <p className="note small">You rated it <b>{myStars}★</b>.</p>}
          <p className="muted small">Only people who ordered this dish can rate it.</p>
        </section>
      </div>
      {item.available && (
        <div className="sheet-foot">
          <Stepper name={item.name} qty={qty} className="stepper light"
            onChange={(by) => setQty((q) => Math.min(20, Math.max(1, q + by)))} />
          <button className="btn btn-primary grow" onClick={add}>
            Add to basket · {money(item.finalPrice * qty)}
            {off(item) > 0 && ` (${off(item)}% off)`}
          </button>
        </div>
      )}
    </dialog>
  );
}
