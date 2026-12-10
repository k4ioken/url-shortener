"use client";

import { useEffect, useState } from "react";
import { Download, Copy, Check } from "lucide-react";
import Modal from "./Modal";
import { useToast } from "./Toast";
import styles from "./LinkDialogs.module.css";

const COLORS = { dark: "#0A0A0A", light: "#FFFFFF" };

const download = (href: string, filename: string) => {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
};

export default function QrModal({
  shortCode,
  shortUrl,
  inactive,
  onClose,
}: {
  shortCode: string;
  shortUrl: string;
  /** Set when the link is disabled or expired, so the code won't currently work */
  inactive?: string;
  onClose: () => void;
}) {
  const toast = useToast();
  const [svg, setSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // qrcode is only needed here, so load it on demand
    import("qrcode")
      .then((QRCode) => QRCode.toString(shortUrl, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: COLORS }))
      .then((markup) => {
        if (!cancelled) setSvg(markup);
      })
      .catch(() => toast.error("Couldn't generate the QR code"));
    return () => {
      cancelled = true;
    };
  }, [shortUrl, toast]);

  const downloadPng = async () => {
    try {
      const QRCode = await import("qrcode");
      const dataUrl = await QRCode.toDataURL(shortUrl, { width: 1024, margin: 2, errorCorrectionLevel: "M", color: COLORS });
      download(dataUrl, `${shortCode}-qr.png`);
    } catch {
      toast.error("Couldn't create the PNG");
    }
  };

  const downloadSvg = () => {
    if (!svg) return;
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    download(url, `${shortCode}-qr.svg`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const copy = () => {
    navigator.clipboard.writeText(shortUrl).then(
      () => {
        setCopied(true);
        toast.success("Copied to clipboard");
        setTimeout(() => setCopied(false), 2000);
      },
      () => toast.error("Couldn't copy - copy it manually")
    );
  };

  return (
    <Modal labelledBy="qr-title" className={styles.qrDialog} onClose={onClose}>
      {({ close }) => (
        <>
          <span className="eyebrow">QR code</span>
          <h3 id="qr-title" className={styles.title}>/{shortCode}</h3>
          <div className={styles.qrPlate}>
            {svg ? (
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL, nothing to optimise
              <img
                className={styles.qrImg}
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
                alt={`QR code for ${shortUrl}`}
              />
            ) : (
              <span className="skeleton" style={{ width: "100%", height: "100%", borderRadius: 6 }} />
            )}
          </div>
          <p className={styles.qrUrl}>{shortUrl}</p>
          {inactive && <p className={styles.qrWarn}>{inactive}</p>}
          <div className={styles.qrActions}>
            <button className="btn-secondary btn-sm" onClick={downloadPng} disabled={!svg} data-autofocus>
              <Download size={14} aria-hidden="true" /> PNG
            </button>
            <button className="btn-secondary btn-sm" onClick={downloadSvg} disabled={!svg}>
              <Download size={14} aria-hidden="true" /> SVG
            </button>
            <button className="btn-secondary btn-sm" onClick={copy}>
              {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} Copy link
            </button>
          </div>
          <button type="button" className="btn-secondary btn-sm" style={{ marginTop: "0.6rem", width: "100%" }} onClick={close}>
            Done
          </button>
        </>
      )}
    </Modal>
  );
}
