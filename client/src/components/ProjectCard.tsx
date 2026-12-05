import { Link } from 'react-router-dom';
import { photoSrc, type WorkProject } from '../content';
import Photo from './Photo';

export default function ProjectCard({ project: p, number }: { project: WorkProject; number?: number }) {
  return (
    <Link to={`/work/${p.id}`} className="card">
      <div className="card-photo">
        <Photo src={photoSrc(p.photos[0])} alt={`${p.name}, ${p.kind}`} />
        {number !== undefined && (
          <span className="card-num" aria-hidden="true">
            {String(number).padStart(2, '0')}
          </span>
        )}
        <span className="card-tag" aria-hidden="true">
          &ldquo;{p.tagline}&rdquo;
        </span>
      </div>
      <div className="card-body">
        <p className="card-cat">{p.category}</p>
        <h3>{p.name}</h3>
        <p className="card-meta">
          {p.location}
          {p.duration ? `, ${p.duration}` : ''}
        </p>
      </div>
    </Link>
  );
}
