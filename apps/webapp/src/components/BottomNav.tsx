type Item = { key: string; label: string; icon: string };
type Props = {
  active: string;
  onChange: (k: string) => void;
  items: Item[];
};

export default function BottomNav({ active, onChange, items }: Props) {
  return (
    <nav className="bottom-nav">
      {items.map(it => (
        <button
          key={it.key}
          className={`nav-item ${active === it.key ? 'active' : ''}`}
          onClick={() => onChange(it.key)}
        >
          <img className="nav-icon" src={it.icon} alt={it.label} />
          <span className="nav-label">{it.label}</span>
          {active === it.key && <div className="progress"><span /></div>}
        </button>
      ))}
    </nav>
  );
}
