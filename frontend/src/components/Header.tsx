'use client';

import styles from './Header.module.css';
import Link from 'next/link';
import { Sun, Moon } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useTheme } from '../lib/theme';
import { useToast } from './Toast';
import Tooltip from './Tooltip';

export default function Header() {
  const { user, loading, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const toast = useToast();

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out');
  };

  const next = theme === 'dark' ? 'light' : 'dark';

  return (
    <header className={styles.header}>
      <div className={styles.container}>
        <div className={styles.logoSection}>
          <div className="live-dot" />
          <Link href="/" className={styles.logo} aria-label="Linkly Home">
            LINKLY
          </Link>
        </div>
        <nav className={styles.nav} aria-label="Main Navigation">
          {user && (
            <>
              <Link href="/#shorten" className={styles.link}>Shorten</Link>
              <Link href="/#analytics" className={styles.link}>Links</Link>
              <Link href="/analytics" className={styles.link}>Analytics</Link>
              <Link href="/settings" className={styles.link}>Settings</Link>
            </>
          )}
          {!user && !loading && (
            <Link href="/#features" className={styles.link}>Features</Link>
          )}

          <Tooltip content={`Switch to ${next} theme`} side="bottom">
            <button
              className="btn-secondary btn-icon btn-sm"
              onClick={toggle}
              aria-label={`Switch to ${next} theme`}
            >
              <span key={theme} className="theme-icon">
                {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
              </span>
            </button>
          </Tooltip>

          {user && (
            <>
              <Tooltip content={`Signed in as ${user.email}`} side="bottom">
                <span className={styles.user} tabIndex={0}>{user.name || user.email}</span>
              </Tooltip>
              <Tooltip content="End this session" side="bottom">
                <button className="btn-secondary btn-sm" onClick={handleLogout}>Sign out</button>
              </Tooltip>
            </>
          )}
          {!user && !loading && (
            <>
              <Link href="/login" className={`${styles.link} ${styles.signin}`}>Sign in</Link>
              <Link href="/login?mode=signup" className="btn-primary btn-sm">Get started</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
