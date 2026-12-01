import { Link } from 'react-router-dom';

export default function AccessDenied() {
  return (
    <main className="access-denied">
      <div className="access-denied-card">
        <p className="eyebrow">Restricted</p>
        <h1>Access denied</h1>
        <p>
          This section has not been shared with your Google account. If you believe you should have access, ask the
          architect to grant it to your signed-in email.
        </p>
        <Link to="/dashboard" className="btn btn-solid">
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
