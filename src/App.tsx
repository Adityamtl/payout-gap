export default function App() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="wrap">
          <a className="brand" href="#top">
            <span className="brand-mark" aria-hidden="true">💧</span>
            <span>
              <span className="brand-name">Payout<span>Gap</span></span>
              <span className="brand-sub" style={{ display: 'block' }}>An X-ray for climate insurance</span>
            </span>
          </a>
          <span className="hackathon-chip">Dev Winter of Creativity</span>
        </div>
      </header>
      <main id="top" className="hero">
        <div className="wrap">
          <h1>When the rains fail, does the payout arrive?</h1>
        </div>
      </main>
    </div>
  );
}
