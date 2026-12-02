// Grey placeholders shaped like the page, shown while its data loads.
export function Skeleton({hero, rows = 4}) {
  return (
    <div className="skel" role="status" aria-label="Loading">
      {hero && <span className="bone skel-hero" />}
      {Array.from({length: rows}, (_, i) => (
        <div key={i} className="skel-row">
          <span className="bone skel-thumb" />
          <span className="skel-lines"><span className="bone" /><span className="bone short" /></span>
          <span className="bone skel-btn" />
        </div>
      ))}
    </div>
  );
}

export const PageSkeleton = (p) => <main className="wrap"><Skeleton hero {...p} /></main>;

export const Spinner = ({text = "Loading…"}) => (
  <p className="spinner" role="status"><span aria-hidden="true" />{text}</p>
);
