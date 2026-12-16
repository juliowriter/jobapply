"use client";

// Last-resort boundary for errors in the root layout itself. Must render its
// own <html>/<body> and can't rely on app styles or components.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "flex", minHeight: "100vh", alignItems: "center", justifyContent: "center", margin: 0, padding: 24, background: "#f8fafc", color: "#0f172a" }}>
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h2 style={{ fontSize: 20, marginBottom: 8 }}>JobApply is having trouble loading</h2>
          <p style={{ fontSize: 14, color: "#64748b", marginBottom: 16 }}>
            Please try again in a moment. If the problem continues, contact support@tayon.ai.
          </p>
          <button
            onClick={() => reset()}
            style={{ padding: "8px 16px", borderRadius: 6, border: "none", background: "#0f172a", color: "#fff", cursor: "pointer" }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
