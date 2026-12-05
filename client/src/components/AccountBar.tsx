import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

// Signed-in email + Sign out, shown at the top of every private screen.
export default function AccountBar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  const signOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="account-bar">
      <p className="account-id">
        Signed in as <strong>{user.email}</strong>
        <span className="tag">{user.role === 'admin' ? 'Admin' : 'Contractor'}</span>
      </p>
      <div className="account-actions">
        {user.role === 'admin' && (
          <Link className="btn btn-small btn-outline" to="/dashboard/trash">
            Trash
          </Link>
        )}
        <button className="btn btn-small btn-outline" onClick={signOut}>
          Sign out
        </button>
      </div>
    </div>
  );
}
