import Link from "next/link";
import { Zap, BarChart3, ShieldCheck, Link2, QrCode, Gauge, ArrowRight } from "lucide-react";
import styles from "./Landing.module.css";

const FEATURES = [
  { icon: Zap, title: "Instant short links", text: "Paste a long URL and get a short one in a click, or pick your own alias." },
  { icon: BarChart3, title: "Live click telemetry", text: "Watch each click arrive, with totals and a log of recent activity per link." },
  { icon: ShieldCheck, title: "Private by default", text: "Your links and analytics are tied to your account. Nobody else can see or edit them." },
  { icon: Gauge, title: "Fast redirects", text: "Hot links are cached so visitors reach their destination without delay." },
  { icon: Link2, title: "Custom aliases", text: "Memorable names like /spring-sale instead of random characters." },
  { icon: QrCode, title: "Built to grow", text: "Clean foundations for QR codes, link expiry and richer analytics." },
];

const STEPS = [
  { n: "01", title: "Paste your link", text: "Drop in any long URL, optionally with a custom alias." },
  { n: "02", title: "Share the short URL", text: "Copy it and use it anywhere: socials, email, print." },
  { n: "03", title: "Watch the signals", text: "Open your dashboard to see clicks come in as they happen." },
];

export default function Landing() {
  return (
    <main className={`${styles.page} fade-in`}>
      <section className={styles.hero}>
        <span className={styles.badge}>
          <span className="live-dot" /> Live routing
        </span>
        <h1 className={styles.title}>
          Short links, <em>clear signals</em>
        </h1>
        <p className={styles.lead}>
          Create trackable short links and watch every click arrive in real time. Free to start, built to be fast.
        </p>
        <div className={styles.ctas}>
          <Link href="/login?mode=signup" className={`btn-primary ${styles.cta}`}>
            Get started free <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <Link href="#how" className={`btn-secondary ${styles.cta}`}>See how it works</Link>
        </div>

        <div className={styles.preview} aria-hidden="true">
          <div className={styles.previewBar}>
            <span /><span /><span />
          </div>
          {[
            ["/spring-sale", "https://shop.example.com/collections/spring-2026", "1,284"],
            ["/docs", "https://example.com/documentation/getting-started", "932"],
            ["/aB3xK9", "https://blog.example.com/posts/launch-announcement", "417"],
          ].map(([code, dest, pings]) => (
            <div key={code} className={styles.previewRow}>
              <span className={styles.previewCode}>{code}</span>
              <span className={styles.previewDest}>{dest}</span>
              <span className={styles.previewPings}>{pings}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className={styles.section}>
        <span className="eyebrow">Features</span>
        <h2 className={styles.h2}>Everything you need to <em>route and measure</em></h2>
        <div className={styles.grid}>
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className={`card ${styles.feature}`}>
              <span className={styles.featureIcon}><Icon size={18} aria-hidden="true" /></span>
              <h3 className={styles.h3}>{title}</h3>
              <p className="muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="how" className={styles.section}>
        <span className="eyebrow">How it works</span>
        <h2 className={styles.h2}>Three steps, <em>no friction</em></h2>
        <ol className={styles.steps}>
          {STEPS.map((s) => (
            <li key={s.n} className={styles.step}>
              <span className={styles.stepNum}>{s.n}</span>
              <h3 className={styles.h3}>{s.title}</h3>
              <p className="muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.final}>
        <h2 className={styles.h2}>Ready to <em>shorten</em> your first link?</h2>
        <Link href="/login?mode=signup" className={`btn-primary ${styles.cta}`}>
          Create a free account <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>

      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} Linkly</span>
        <span>Short links, clear signals.</span>
      </footer>
    </main>
  );
}
