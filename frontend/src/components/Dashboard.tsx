"use client";

import { useState } from "react";
import ShortenForm from "./ShortenForm";
import UrlList from "./UrlList";
import VerifyBanner from "./VerifyBanner";
import styles from "../app/page.module.css";

export default function Dashboard() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  return (
    <main className={`${styles.page} fade-in`}>
      <section id="shorten" className={styles.hero}>
        <span className={styles.badge}>
          <span className="live-dot" /> Live routing
        </span>
        <h1 className={styles.title}>
          Short links, <em>clear signals</em>
        </h1>
        <p className={styles.lead}>
          Create trackable short links and watch every click arrive in real time.
        </p>
        <div className={styles.formWrap}>
          <VerifyBanner />
          <ShortenForm onShortened={() => setRefreshTrigger((n) => n + 1)} />
        </div>
      </section>

      <section id="analytics">
        <UrlList refreshTrigger={refreshTrigger} />
      </section>
    </main>
  );
}
