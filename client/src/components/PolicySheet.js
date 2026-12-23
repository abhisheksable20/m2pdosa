import {useEffect, useRef, useState} from "react";
import {LEGAL} from "../pages/Info";
import {Close} from "./icons";
import useModal from "./useModal";

const POLICY_TABS = [["terms", "Terms"], ["privacy", "Privacy"], ["refunds", "Refunds"]];

// The policies read over checkout, so the basket isn't lost.
// "I agree" ticks the first-order box and closes the sheet.
export default function PolicySheet({tab: first, onAgree, onClose}) {
  const modal = useModal(onClose);
  const body = useRef(null);
  const [tab, setTab] = useState(first);
  const {title, sections} = LEGAL[tab];

  useEffect(() => { body.current.scrollTop = 0; }, [tab]);

  return (
    <dialog {...modal} className="sheet policy-sheet" aria-label="Our policies">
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
