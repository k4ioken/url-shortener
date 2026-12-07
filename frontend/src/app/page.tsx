"use client";

import { useAuth } from "../lib/auth";
import Dashboard from "../components/Dashboard";
import Landing from "../components/Landing";

export default function Home() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "1.25rem", paddingTop: "8rem" }}>
        <span className="skeleton" style={{ width: "9rem", height: "1.6rem", borderRadius: 999 }} />
        <span className="skeleton" style={{ width: "min(32rem, 90%)", height: "4.5rem" }} />
        <span className="skeleton" style={{ width: "min(24rem, 80%)", height: "1.2rem" }} />
      </div>
    );
  }

  return user ? <Dashboard /> : <Landing />;
}
