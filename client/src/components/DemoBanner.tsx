export default function DemoBanner({ children }: { children?: React.ReactNode }) {
  return (
    <div className="demo-banner" role="note">
      <strong>Demo mode.</strong>{' '}
      {children ??
        'Google sign-in is not connected yet, so sign-in and project access use sample clients. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to server/.env to go live.'}
    </div>
  );
}
