import {useEffect, useRef, useState} from "react";
import {money} from "../api";
import {cartKey, useCart} from "../cart";
import {Clock, Close, Plate, Star} from "./icons";
import {JainChoice} from "./Jain";
import {off, prepText} from "./DishRow";
import Stepper from "./Stepper";

// Slide-up details for one dish: photo, rating breakdown and Add to basket.
// quick: only the Regular/Jain choice, from a dish's Add button.
export default function DishSheet({item, best, myStars, quick, onAdd, onClose}) {
  const ref = useRef(null);
  const {change, jainMode, setJainMode} = useCart();
  const [qty, setQty] = useState(1);
  const [jain, setJain] = useState(jainMode && item.jain);
  const [always, setAlways] = useState(false);

  // No close() on cleanup: it fires onClose, and React's dev mode runs this
  // effect twice, which shut the sheet at once. Unmounting removes it anyway.
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);

  const add = () => {
    change(cartKey(item.id, item.jain && jain), qty);
    if (always && jain) setJainMode(true);
    onClose();
    onAdd?.();
  };
  const {rating} = item;
  const top = Math.max(1, ...rating.dist);

  return (
    <dialog ref={ref} className={`sheet ${quick ? "quick" : ""}`} aria-label={item.name}
      onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {quick ? (
        <div className="sheet-body">
          <div className="row between">
            <div>
              <h2>{item.name}</h2>
              <p className="muted small">How would you like it?</p>
            </div>
            <button className="sheet-close static" aria-label="Close" onClick={onClose}><Close /></button>
          </div>
          <JainChoice jain={jain} onChange={setJain} />
          {jain && (
            <label className="jain-always">
              <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} />
              Always make my food Jain
            </label>
          )}
        </div>
      ) : <>
      <div className="sheet-photo">
        {item.img ? <img src={item.img} alt={item.name} /> : <Plate size={220} />}
        <button className="sheet-close" aria-label="Close" onClick={onClose}><Close /></button>
        {best && <span className="tag">Best seller</span>}
      </div>
      <div className="sheet-body">
        <h2>{item.name}</h2>
        <p className="muted small prep"><Clock size={14} />{prepText(item)} · {item.category}</p>
        {item.jain && (
          <section className="stack-sm" aria-label="How it's made">
            <h3>Choose how it's made</h3>
            <JainChoice jain={jain} onChange={setJain} />
          </section>
        )}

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
      </>}
      {item.available && (
        <div className="sheet-foot">
          <Stepper name={item.name} qty={qty} className="stepper light"
            onChange={(by) => setQty((q) => Math.min(20, Math.max(1, q + by)))} />
          <button className="btn btn-primary grow" onClick={add}>
            Add{jain && item.jain ? " Jain" : ""} to basket · {money(item.finalPrice * qty)}
            {off(item) > 0 && ` (${off(item)}% off)`}
          </button>
        </div>
      )}
    </dialog>
  );
}
