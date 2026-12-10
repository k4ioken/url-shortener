import Link from "next/link";
import styles from "./StatusPage.module.css";

type Props = {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
};

export default function StatusPage({ icon, eyebrow, title, children, actions }: Props) {
  return (
    <main className={`${styles.page} page-enter`}>
      <div className={styles.icon} aria-hidden="true">{icon}</div>
      <span className="eyebrow">{eyebrow}</span>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.text}>{children}</p>
      <div className={styles.actions}>
        {actions ?? (
          <>
            <Link href="/" className="btn-secondary">Go to Linkly</Link>
            <Link href="/login?mode=signup" className="btn-primary">Create your own link</Link>
          </>
        )}
      </div>
    </main>
  );
}
