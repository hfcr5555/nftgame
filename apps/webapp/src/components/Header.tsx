export default function Header() {
  return (
    <div className="header">
      <div className="header-row">
        <div className="header-badge">✖ Закрыть</div>
        <div style={{display:'flex', gap:8}}>
          <div className="currency"><span className="dot"></span><b>0</b></div>
          <div className="currency"><span className="dot"></span><b>0</b></div>
          <div className="currency"><span className="dot"></span><b>0</b></div>
        </div>
        <div className="header-badge">⋮</div>
      </div>
    </div>
  );
}
