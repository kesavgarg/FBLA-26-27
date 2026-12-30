"use client";

/**
 * Last resort: shown only if the site layout itself fails. It replaces the
 * whole page, so it can't use our header, styles or language setting. That is
 * why the styles are inline and the message is in both languages.
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#fff", color: "#18324b", fontFamily: "system-ui, sans-serif" }}>
        <title>Goodson Drug Co.</title>
        <main style={{ maxWidth: "32rem", padding: "2rem" }}>
          <h1 style={{ fontSize: "1.9rem" }}>This page couldn’t load</h1>
          <p style={{ fontSize: "1.1rem", lineHeight: 1.6 }}>The problem is on our side. Please try again in a minute.</p>
          <p lang="es" style={{ fontSize: "1.1rem", lineHeight: 1.6 }}>El problema es nuestro. Inténtelo de nuevo en un minuto.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ minHeight: 48, padding: "0 1.6rem", border: 0, borderRadius: 999, background: "#1f6fa8", color: "#fff", font: "inherit", fontWeight: 600, cursor: "pointer" }}
          >
            Try again · Intentar de nuevo
          </button>
        </main>
      </body>
    </html>
  );
}
