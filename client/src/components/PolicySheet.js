import {useEffect, useRef, useState} from "react";
import {LEGAL} from "../pages/Info";
import {Close} from "./icons";

export const POLICY_TABS = [["terms", "Terms"], ["privacy", "Privacy"], ["refunds", "Refunds"]];

// The policies read over checkout, so the basket isn't lost.
// "I agree" ticks the first-order box and closes the sheet.
export default function PolicySheet({tab: first, onAgree, onClose}) {
  const ref = useRef(null);
  const body = useRef(null);
  const [tab, setTab] = useState(first);
  const {title, sections} = LEGAL[tab];

  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);
  useEffect(() => { body.current.scrollTop = 0; }, [tab]);

  return (
    <dialog ref={ref} className="sheet policy-sheet" aria-label="Our policies"
      onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="policy-top">
        <div className="sheet-head">
          <div role="tablist" aria-label="Policies" className="policy-tabs">
            {POLICY_TABS.map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k}
                className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{label}</button>
            ))}
          </div>
          <button type="button" className="sheet-close static" aria-label="Close" onClick={onClose}><Close /></button>
        </div>
      </div>
      <div ref={body} className="policy-body" role="tabpanel" aria-label={title}>
        <h2>{title}</h2>
        {sections.map(([h, t]) => <section key={h}><h3>{h}</h3><p>{t}</p></section>)}
      </div>
      <div className="policy-foot">
        <button type="button" className="btn btn-primary block" onClick={onAgree}>I agree</button>
      </div>
    </dialog>
  );
}
