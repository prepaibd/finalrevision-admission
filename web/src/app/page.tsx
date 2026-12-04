import Link from "next/link";

export default function Landing() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: "2rem",
        textAlign: "center",
      }}
    >
      <div style={{ maxWidth: 560 }}>
        <h1 style={{ fontSize: "clamp(2rem, 6vw, 3.25rem)", margin: 0, letterSpacing: "-0.02em" }}>
          Last Moment
        </h1>
        <p style={{ fontSize: "1.1rem", opacity: 0.75, margin: "1rem 0 2rem", lineHeight: 1.6 }}>
          DU admission final revision. Paper finals, subject finals and weekly exams, with solutions.
        </p>
        <Link
          href="/study"
          style={{
            display: "inline-block",
            padding: "0.8rem 1.8rem",
            borderRadius: 999,
            background: "#2563eb",
            color: "#fff",
            textDecoration: "none",
            fontWeight: 600,
          }}
        >
          Start studying
        </Link>
      </div>
    </main>
  );
}
