"use client";

import { useState } from "react";
import styles from "./ShortenForm.module.css";
import { isUnverifiedError, shortenUrl } from "../lib/api";
import { useAuth } from "../lib/auth";
import { Link2, Copy, Check } from "lucide-react";
import { useToast } from "./Toast";
import Tooltip from "./Tooltip";
import ExpiryPicker, { resolveExpiry, type Expiry } from "./ExpiryPicker";
import { destinationError } from "../lib/validate";

export default function ShortenForm({ onShortened }: { onShortened: () => void }) {
  const toast = useToast();
  const { user, setUser } = useAuth();
  const locked = user?.emailVerified === false;
  const [url, setUrl] = useState("");
  const [alias, setAlias] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ shortUrl: string; shortCode: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ url?: string; alias?: string; expiry?: string }>({});
  const [expiry, setExpiry] = useState<Expiry>({ kind: "never" });

  const validate = () => {
    const next: { url?: string; alias?: string; expiry?: string } = {};
    const urlError = destinationError(url.trim());
    if (urlError) next.url = urlError;
    const resolved = resolveExpiry(expiry);
    if ("error" in resolved) next.expiry = resolved.error;
    if (alias && !/^[a-zA-Z0-9_-]{3,20}$/.test(alias)) {
      next.alias = "3–20 letters, numbers, _ or -";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked || !validate()) return;
    setLoading(true);
    setError("");
    setResult(null);
    setCopied(false);

    try {
      const resolved = resolveExpiry(expiry);
      const data = await shortenUrl(url.trim(), alias || undefined, "iso" in resolved ? resolved.iso : null);
      setResult(data);
      setUrl("");
      setAlias("");
      setExpiry({ kind: "never" });
      onShortened();
      toast.success("Short link created");
    } catch (err) {
      if (isUnverifiedError(err) && user) {
        setUser({ ...user, emailVerified: false });
        return;
      }
      const message = err instanceof Error ? err.message : "Failed to shorten URL";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (result) {
      navigator.clipboard.writeText(result.shortUrl).then(
        () => toast.success("Copied to clipboard"),
        () => toast.error("Couldn't copy - copy it manually")
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className={styles.wrapper}>
      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <div className={styles.formGroup}>
          <label htmlFor="destination-url" className="eyebrow eyebrow-sage">Destination URL</label>
          <div className={styles.inputWrap}>
            <Link2 className={styles.inputIcon} size={18} aria-hidden="true" />
            <input
              id="destination-url"
              type="url"
              aria-invalid={!!fieldErrors.url}
              aria-describedby={fieldErrors.url ? "url-error" : undefined}
              placeholder="https://example.com/long-path"
              className={`input ${styles.pl} ${fieldErrors.url ? styles.invalid : ""}`}
              value={url}
              onChange={(e) => { setUrl(e.target.value); if (fieldErrors.url) setFieldErrors((f) => ({ ...f, url: undefined })); }}
              aria-label="Destination URL"
            />
          </div>
          {fieldErrors.url && <span id="url-error" className={`${styles.fieldError} fade-in`}>{fieldErrors.url}</span>}
        </div>
        
        <div className={styles.formGroup}>
          <label htmlFor="custom-alias" className="eyebrow eyebrow-sage">Custom alias (optional)</label>
          <input
            id="custom-alias"
            maxLength={20}
            type="text"
            placeholder="my-campaign-01"
            className={`input ${fieldErrors.alias ? styles.invalid : ""}`}
            aria-invalid={!!fieldErrors.alias}
            aria-describedby={fieldErrors.alias ? "alias-error" : undefined}
            value={alias}
            onChange={(e) => { setAlias(e.target.value); if (fieldErrors.alias) setFieldErrors((f) => ({ ...f, alias: undefined })); }}
            aria-label="Custom Alias"
          />
          {fieldErrors.alias && <span id="alias-error" className={`${styles.fieldError} fade-in`}>{fieldErrors.alias}</span>}
        </div>

        <ExpiryPicker
          id="new-expiry"
          label={<span id="new-expiry-label" className="eyebrow eyebrow-sage">Expires</span>}
          classes={{ root: styles.expiryRow, lead: styles.expiryLead, input: styles.expiryInput, hint: styles.expiryHint, error: styles.expiryError }}
          value={expiry}
          error={fieldErrors.expiry}
          onChange={(v) => { setExpiry(v); if (fieldErrors.expiry) setFieldErrors((f) => ({ ...f, expiry: undefined })); }}
        />

        <button type="submit" className={`btn-primary ${styles.submitBtn}`} disabled={loading || locked}
          title={locked ? "Confirm your email to create links" : undefined}>
          {loading ? "Working…" : "Shorten link"}
        </button>
      </form>

      {error && (
        <div className={`${styles.error} fade-up`} role="alert">
          {error}
        </div>
      )}
      
      {result && (
        <div className={`card ${styles.successCard} fade-up`} role="status" aria-live="polite">
          <span className="eyebrow">LINK READY</span>
          <div className={styles.successContent}>
            <Tooltip content="Open in a new tab" block>
              <a href={result.shortUrl} target="_blank" rel="noreferrer" className={styles.resultLink}>
                {result.shortUrl}
              </a>
            </Tooltip>
            <Tooltip content={copied ? "Copied!" : "Copy to clipboard"}>
              <button
                onClick={handleCopy}
                className="btn-secondary btn-icon"
                aria-label={copied ? "Copied to clipboard" : "Copy to clipboard"}
              >
                {copied ? <Check size={16} aria-hidden="true" color="var(--clean-white)" /> : <Copy size={16} aria-hidden="true" />}
              </button>
            </Tooltip>
          </div>
        </div>
      )}
    </div>
  );
}
