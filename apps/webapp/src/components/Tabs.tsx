type Props = {
  active: string;
  onChange: (key: string) => void;
  items: { key: string; title: string }[];
};

export default function Tabs({ active, onChange, items }: Props) {
  return (
    <div className="tabs">
      {items.map(it => (
        <button
          key={it.key}
          className={`tab ${active === it.key ? 'active' : ''}`}
          onClick={() => onChange(it.key)}
        >
          {it.title}
        </button>
      ))}
    </div>
  );
}
