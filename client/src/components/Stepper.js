// − qty + control; name is used for the buttons' accessible labels.
export default function Stepper({name, qty, onChange, className = "stepper"}) {
  return (
    <span className={className}>
      <button type="button" aria-label={`Remove one ${name}`} onClick={() => onChange(-1)}>−</button>
      <b>{qty}</b>
      <button type="button" aria-label={`Add one ${name}`} onClick={() => onChange(1)}>+</button>
    </span>
  );
}
