type Props = {
  img: string;
  name: string;
  price?: number;         // если нет цены — покажем Free
  onClick?: () => void;
};

export default function CaseCard({ img, name, price, onClick }: Props) {
  return (
    <div className="card" onClick={onClick}>
      <img className="card-img" src={img} alt={name} />
      <div className="card-name">{name}</div>
      <div className="price">
        <span className="star" /> {price ? price : 'Free'}
      </div>
    </div>
  );
}
