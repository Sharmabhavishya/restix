"use client";

// Last-resort boundary when the root layout itself fails. It must render its own document.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ fontFamily: "system-ui, sans-serif", colorScheme: "light dark", background: "light-dark(#f9fafb, #0b0b0c)", color: "light-dark(#111827, #f2f2f3)", margin: 0 }}>
        <main style={{ maxWidth: 560, margin: "0 auto", padding: "96px 16px" }}>
          <h1 style={{ fontSize: 36, lineHeight: 1.1, margin: 0 }}>ResTix is having a moment</h1>
          <p style={{ fontSize: 17, color: "light-dark(#5f6672, #a3a3ab)", lineHeight: 1.6 }}>
            Something failed before the page could load. Please try again in a minute.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 24, height: 44, padding: "0 20px", borderRadius: 6, border: 0, background: "#b8336a", color: "#fff", fontSize: 15, cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
