import React, { useState } from "react";
import { ArrowLeft, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { loginOwnerPasscode, setupOwnerPasscode } from "../utils/api";
import { studioAudio } from "../utils/sound";

interface OwnerGateProps {
  configured: boolean;
  onUnlocked: () => void;
}

export const OwnerGate: React.FC<OwnerGateProps> = ({
  configured,
  onUnlocked,
}) => {
  const [passcode, setPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = passcode.trim();
    if (trimmed.length < 6) {
      setError("Use at least 6 characters for your host passcode.");
      return;
    }

    if (!configured && trimmed !== confirmPasscode.trim()) {
      setError("Passcodes do not match—try typing them again.");
      return;
    }

    setBusy(true);
    const result = configured
      ? await loginOwnerPasscode(trimmed)
      : await setupOwnerPasscode(trimmed);
    setBusy(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    studioAudio.playChime();
    onUnlocked();
  };

  return (
    <main className="owner-gate-stage">
      <section
        id="owner-passcode-gate"
        className="owner-gate-card"
        aria-labelledby="owner-gate-title"
      >
        <div className="owner-gate-icon" aria-hidden="true">
          {configured ? <Lock size={24} /> : <KeyRound size={24} />}
        </div>

        <h1 id="owner-gate-title" className="owner-gate-title">
          {configured ? "Principal Host Sign-In" : "Create Your Host Passcode"}
        </h1>

        <p className="owner-gate-sub">
          {configured
            ? "This private studio is locked so only you can switch QR editions or edit your card’s picture, background, and details."
            : "First-time setup: pick a private passcode (6+ characters). It is scrambled with PBKDF2 before saving, and once set, only you can unlock /host."}
        </p>

        {error && (
          <div id="owner-gate-error" className="studio-banner" role="alert">
            <span>{error}</span>
          </div>
        )}

        <form className="handoff-form" onSubmit={(e) => void handleSubmit(e)}>
          <div className="field-group">
            <label htmlFor="owner-passcode-input" className="field-label">
              {configured ? "Owner Passcode" : "New Owner Passcode (6+ chars)"}
            </label>
            <input
              id="owner-passcode-input"
              type="password"
              className="studio-input"
              autoComplete={configured ? "current-password" : "new-password"}
              placeholder="Enter your private passcode"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              required
            />
          </div>

          {!configured && (
            <div className="field-group">
              <label htmlFor="owner-passcode-confirm" className="field-label">
                Confirm Passcode
              </label>
              <input
                id="owner-passcode-confirm"
                type="password"
                className="studio-input"
                autoComplete="new-password"
                placeholder="Type it one more time"
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                required
              />
            </div>
          )}

          <button
            type="submit"
            id="btn-owner-unlock"
            className="btn-primary"
            disabled={busy}
          >
            <ShieldCheck size={17} />
            {busy
              ? "Verifying..."
              : configured
                ? "Unlock Host Studio"
                : "Save Passcode & Unlock"}
          </button>
        </form>

        <a href="/" className="owner-gate-back-link">
          <ArrowLeft size={14} />
          Back to Public Visitor Card
        </a>
      </section>
    </main>
  );
};
