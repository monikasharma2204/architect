import { COMPANY } from '../content';

// Renders the company name with the final "s" oversized, as the owner asked.
export default function BrandName() {
  const name = COMPANY.name;
  return (
    <>
      {name.slice(0, -1)}
      <span className="brand-s">{name.slice(-1)}</span>
    </>
  );
}
