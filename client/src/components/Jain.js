import {useCart} from "../cart";
import {Leaf} from "./icons";

export const JAIN_RULE = "No onion, garlic, potato or root vegetables";

export const JainTag = ({text = "Jain available"}) => (
  <span className="jain-tag"><Leaf size={13} />{text}</span>
);

// "Jain food" switch: on shows Jain dishes only and adds them as Jain.
export function JainSwitch({count}) {
  const {jainMode, setJainMode} = useCart();
  return (
    <label className={`jain-switch ${jainMode ? "on" : ""}`}>
      <span className="jain-icon"><Leaf size={22} /></span>
      <span className="grow">
        <b>Jain food</b>
        <small>{jainMode ? `Showing ${count ?? "Jain"} Jain dishes. Everything you add is made Jain.`
          : JAIN_RULE}</small>
      </span>
      <input type="checkbox" role="switch" className="switch" checked={jainMode}
        onChange={(e) => setJainMode(e.target.checked)} />
    </label>
  );
}

// Regular or Jain, as two tappable cards.
export function JainChoice({jain, onChange}) {
  const card = (value, title, sub) => (
    <label className={`jain-card ${value ? "is-jain" : ""} ${jain === value ? "on" : ""}`}>
      <input type="radio" name="jain-choice" checked={jain === value}
        onChange={() => onChange(value)} />
      {value && <Leaf size={22} />}
      <b>{title}</b>
      <small>{sub}</small>
    </label>
  );
  return (
    <div className="jain-choice" role="radiogroup" aria-label="How it's made">
      {card(false, "Regular", "As on the menu")}
      {card(true, "Jain", JAIN_RULE)}
    </div>
  );
}
