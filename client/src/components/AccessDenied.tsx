export default function AccessDenied({ message }: { message?: string }) {
  return (
    <div className="state-card" role="alert">
      <h2>Access denied</h2>
      <p>
        {message ||
          "You do not have access to this project. Ask Aditya Construction to share it with your Google account."}
      </p>
    </div>
  );
}
