export function Keywords({ hit, missed }: { hit: string[]; missed: string[] }) {
  if (hit.length + missed.length === 0) return <p className="muted small">The JD has no extra keywords beyond the skills above.</p>;
  return (
    <div className="kw-cols">
      <div>
        <h3 className="label-h">Found word for word</h3>
        {hit.length ? (
          <ul className="chips">
            {hit.map((k) => (
              <li key={k} className="chip">
                {k}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">None yet.</p>
        )}
      </div>
      <div>
        <h3 className="label-h pen-text">Not in your resume</h3>
        {missed.length ? (
          <ul className="chips">
            {missed.map((k) => (
              <li key={k} className="chip missed">
                {k}
              </li>
            ))}
          </ul>
        ) : (
          <p className="small">All of them are there.</p>
        )}
      </div>
    </div>
  );
}
