// Page title, a short line under it, and the page's own actions on the right.
export default function PageHead({title, sub, children}) {
  return (
    <div className="a-head">
      <div>
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="a-actions">{children}</div>}
    </div>
  );
}
