// Shown when a signed-in Google account has not been granted any project
// access, or opens a section link it was not approved for.
export default function NoAccess() {
  return (
    <div className="state-card" role="alert">
      <h2>No project access</h2>
      <p>This Google account hasn&rsquo;t been granted project access.</p>
      <p className="muted">
        Ask Aditya Construction to approve this account for a section, or sign in with the approved Google
        account.
      </p>
      <a className="btn btn-green" href="/api/auth/google?mode=signin">
        Switch Google account
      </a>
    </div>
  );
}
