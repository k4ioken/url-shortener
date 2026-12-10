"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Inbox, MailOpen, RefreshCw } from "lucide-react";
import { getDevMail, type DevMail } from "../../../lib/api";
import StatusPage from "../../../components/StatusPage";
import styles from "./inbox.module.css";

type State = { status: "loading" } | { status: "off" } | { status: "ready"; mails: DevMail[] };

const POLL_MS = 4000;

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

// Links in the email open in this tab, outside the preview frame.
const withBase = (html: string) => `<base target="_top">${html}`;

export default function DevInbox() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [spin, setSpin] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      getDevMail()
        .then(({ data }) => { if (!cancelled) setState({ status: "ready", mails: data }); })
        .catch(() => { if (!cancelled) setState({ status: "off" }); });
    load();
    const id = setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [spin]);

  if (state.status === "loading") {
    return (
      <div className={styles.page} aria-busy="true">
        <span className="skeleton" style={{ width: "12rem", height: "2.5rem" }} />
        <span className="skeleton" style={{ width: "100%", height: "28rem", borderRadius: 16 }} />
      </div>
    );
  }

  if (state.status === "off") {
    return (
      <StatusPage icon={<Inbox size={28} />} eyebrow="Dev inbox" title="Emails are being delivered"
        actions={<Link href="/" className="btn-secondary">Go to Linkly</Link>}>
        The dev inbox is only available locally while no SMTP server is configured. Check your real inbox instead.
      </StatusPage>
    );
  }

  const { mails } = state;
  const selected = mails.find((m) => m.id === selectedId) ?? mails[0];

  return (
    <main className={`${styles.page} page-enter`}>
      <header className={styles.header}>
        <div>
          <span className="eyebrow">Development</span>
          <h1 className={styles.title}>Dev inbox</h1>
          <p className="muted">
            No email server is configured, so emails stay on this machine and show up here instead.
          </p>
        </div>
        <button type="button" className="btn-secondary" onClick={() => setSpin((n) => n + 1)}>
          <RefreshCw size={15} aria-hidden="true" key={spin} className={spin ? styles.turn : undefined} /> Refresh
        </button>
      </header>

      {mails.length === 0 ? (
        <div className={`card ${styles.empty}`}>
          <MailOpen size={26} aria-hidden="true" />
          <p>No emails yet. Sign up, resend a confirmation or request a password reset and it lands here.</p>
        </div>
      ) : (
        <div className={`card ${styles.inbox}`}>
          <ul className={styles.list} aria-label="Emails">
            {mails.map((m) => (
              <li key={m.id}>
                <button type="button" className={`${styles.item} ${m.id === selected.id ? styles.active : ""}`}
                  aria-current={m.id === selected.id} onClick={() => setSelectedId(m.id)}>
                  <span className={styles.subject}>{m.subject}</span>
                  <span className={styles.meta}>
                    <span className={styles.to}>{m.to}</span>
                    <time dateTime={m.sentAt}>{timeFmt.format(new Date(m.sentAt))}</time>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <section className={styles.preview} aria-label="Email preview">
            <div className={styles.previewHead}>
              <strong>{selected.subject}</strong>
              <span>To <span className={styles.to}>{selected.to}</span></span>
            </div>
            <iframe key={selected.id} title={selected.subject} className={styles.frame}
              srcDoc={withBase(selected.html)}
              sandbox="allow-top-navigation-by-user-activation allow-popups" />
          </section>
        </div>
      )}
    </main>
  );
}
