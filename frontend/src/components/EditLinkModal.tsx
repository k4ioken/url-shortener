"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import Modal from "./Modal";
import ExpiryPicker, { expiryFromIso, resolveExpiry, type Expiry } from "./ExpiryPicker";
import { isUnverifiedError, updateUrl, type LinkItem, type LinkPatch } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useToast } from "./Toast";
import { destinationError } from "../lib/validate";
import styles from "./LinkDialogs.module.css";

export default function EditLinkModal({
  link,
  onSaved,
  onClose,
}: {
  link: LinkItem;
  onSaved: (link: LinkItem) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const { user, setUser } = useAuth();
  const [destination, setDestination] = useState(link.originalUrl);
  const [initialExpiry] = useState<Expiry>(() => expiryFromIso(link.expiresAt));
  const [expiry, setExpiry] = useState<Expiry>(initialExpiry);
  const [errors, setErrors] = useState<{ url?: string; expiry?: string }>({});
  const [saving, setSaving] = useState(false);

  const save = async (close: () => void) => {
    const next: typeof errors = {};
    const url = destination.trim();
    const urlError = destinationError(url);
    if (urlError) next.url = urlError;
    // Untouched expiry (even one already in the past) is left as is, not re-validated
    const expiryUnchanged = JSON.stringify(expiry) === JSON.stringify(initialExpiry);
    const resolved = expiryUnchanged ? null : resolveExpiry(expiry);
    if (resolved && "error" in resolved) next.expiry = resolved.error;
    setErrors(next);
    if (next.url || next.expiry) return;

    const patch: LinkPatch = {};
    if (url !== link.originalUrl) patch.originalUrl = url;
    if (resolved && "iso" in resolved) patch.expiresAt = resolved.iso;

    if (Object.keys(patch).length === 0) {
      close();
      return;
    }

    setSaving(true);
    try {
      const res = await updateUrl(link.id, patch);
      onSaved(res.data);
      toast.success("Link updated");
      close();
    } catch (err) {
      if (isUnverifiedError(err) && user) setUser({ ...user, emailVerified: false });
      toast.error(err instanceof Error ? err.message : "Failed to update link");
      setSaving(false);
    }
  };

  return (
    <Modal labelledBy="edit-title" describedBy="edit-desc" className={styles.dialog} dismissable={!saving} onClose={onClose}>
      {({ close }) => (
        <>
          <span className="eyebrow">Edit link</span>
          <h3 id="edit-title" className={styles.title}>/{link.shortCode}</h3>
          <p id="edit-desc" className={styles.sub}>
            The short link stays the same. Changes apply to the next click.
          </p>
          <form
            className={styles.form}
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              save(close);
            }}
          >
            <div className={styles.field}>
              <label htmlFor="edit-destination" className="label">Destination URL</label>
              <input
                id="edit-destination"
                type="url"
                data-autofocus
                className={`input ${errors.url ? styles.invalid : ""}`}
                aria-invalid={!!errors.url}
                aria-describedby={errors.url ? "edit-destination-error" : undefined}
                value={destination}
                onChange={(e) => {
                  setDestination(e.target.value);
                  if (errors.url) setErrors((x) => ({ ...x, url: undefined }));
                }}
              />
              {errors.url && <span id="edit-destination-error" className={`${styles.fieldError} fade-in`}>{errors.url}</span>}
            </div>

            <div className={styles.field}>
              <span id="edit-expiry-label" className="label">Expires</span>
              <ExpiryPicker
                id="edit-expiry"
                value={expiry}
                error={errors.expiry}
                onChange={(v) => {
                  setExpiry(v);
                  if (errors.expiry) setErrors((x) => ({ ...x, expiry: undefined }));
                }}
              />
            </div>

            <div className={styles.actions}>
              <button type="button" className="btn-secondary" onClick={close} disabled={saving}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving && <Loader2 size={16} className="spin" aria-hidden="true" />}
                {saving ? "Saving" : "Save changes"}
              </button>
            </div>
          </form>
        </>
      )}
    </Modal>
  );
}
