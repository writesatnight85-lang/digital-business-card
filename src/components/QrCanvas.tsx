import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { AlertTriangle, Download, RefreshCw } from "lucide-react";

interface QrCanvasProps {
  value: string;
  monogram: string;
  downloadName: string;
  caption?: string;
  onDownloaded?: () => void;
}

/**
 * Generates crisp, high-error-correction QR codes 100% locally in the browser.
 * No third-party QR servers are ever called, keeping contact data strictly on-device.
 */
export const QrCanvas: React.FC<QrCanvasProps> = ({
  value,
  monogram,
  downloadName,
  caption,
  onDownloaded,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    const canvas = canvasRef.current;
    if (!canvas) return;

    QRCode.toCanvas(
      canvas,
      value,
      {
        width: 240,
        margin: 1,
        errorCorrectionLevel: "H",
        color: {
          dark: "#141d17",
          light: "#fbf8f2",
        },
      },
      (err) => {
        if (cancelled) return;
        if (err) {
          setStatus("error");
        } else {
          setStatus("ready");
        }
      }
    );

    return () => {
      cancelled = true;
    };
  }, [value, retryCount]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas || status !== "ready") return;
    try {
      const dataUrl = canvas.toDataURL("image/png");
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${downloadName}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onDownloaded?.();
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className="qr-frame-card">
      <div className="qr-paper-mat" aria-live="polite">
        <canvas
          ref={canvasRef}
          className="qr-canvas-el"
          aria-label={caption ? `Scannable QR code: ${caption}` : "Scannable QR code"}
          style={{ opacity: status === "ready" ? 1 : 0.25 }}
        />
        {status === "ready" && (
          <div className="qr-center-monogram" aria-hidden="true">
            {(monogram.trim().slice(0, 2) || "ML").toUpperCase()}
          </div>
        )}
        {status === "error" && (
          <div
            role="alert"
            style={{
              position: "absolute",
              inset: 12,
              background: "#fbf8f2",
              color: "#17211a",
              borderRadius: 12,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: 12,
              textAlign: "center",
              fontSize: "0.8rem",
            }}
          >
            <AlertTriangle size={20} color="#cfa15a" />
            <span>Could not draw QR code.</span>
            <button
              type="button"
              className="studio-banner-btn"
              onClick={() => setRetryCount((c) => c + 1)}
            >
              <RefreshCw size={13} style={{ marginRight: 5 }} />
              Try again
            </button>
          </div>
        )}
      </div>

      {caption && (
        <div className="qr-url-pill" title={caption}>
          {caption}
        </div>
      )}

      {status === "ready" && (
        <button
          type="button"
          id="btn-download-qr"
          className="btn-secondary"
          onClick={handleDownloadPng}
          style={{ width: "100%" }}
        >
          <Download size={16} />
          Save QR Image (.png)
        </button>
      )}
    </div>
  );
};
