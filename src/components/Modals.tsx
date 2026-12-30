import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  Download,
  Image as ImageIcon,
  KeyRound,
  Palette,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { changeOwnerPasscode } from "../utils/api";
import {
  AVATAR_FRAMES,
  BACKGROUND_SCENES,
  CARD_SURFACES,
  DEFAULT_VISUALS,
  EDITIONS,
  FIELD_METADATA,
  SAMPLE_PROFILE,
} from "../data/sampleProfile";
import type {
  CardProfile,
  CardVisuals,
  ContactFieldKey,
  SavedConnection,
} from "../types/card";
import {
  processAvatarImage,
  processBackgroundImage,
} from "../utils/imageTools";
import { studioAudio } from "../utils/sound";
import { parseImportedConnections } from "../utils/storage";
import { buildConnectionVCard, downloadTextFile } from "../utils/vcard";

/* ==========================================================================
   Card & Visual Studio Modal (Picture, Background, Contact & Collector Stats)
   ========================================================================== */

interface ProfileEditorModalProps {
  initialTab: "visuals" | "details";
  profile: CardProfile;
  visuals: CardVisuals;
  onSaveProfile: (updated: CardProfile) => void;
  onUpdateVisuals: (updated: CardVisuals) => void;
  onResetAll: () => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const ProfileEditorModal: React.FC<ProfileEditorModalProps> = ({
  initialTab,
  profile,
  visuals,
  onSaveProfile,
  onUpdateVisuals,
  onResetAll,
  onClose,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<"visuals" | "details">(initialTab);
  const [draft, setDraft] = useState<CardProfile>(profile);
  const [imageError, setImageError] = useState<string | null>(null);
  const [busyUpload, setBusyUpload] = useState<"avatar" | "bg" | null>(null);
  const [currentPin, setCurrentPin] = useState("");
  const [nextPin, setNextPin] = useState("");
  const [pinBusy, setPinBusy] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const updateField = (key: ContactFieldKey, val: string) => {
    setDraft((prev) => ({
      ...prev,
      isSampleData: false,
      fields: {
        ...prev.fields,
        [key]: val,
      },
    }));
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImageError(null);
    setBusyUpload("avatar");
    const result = await processAvatarImage(file);
    setBusyUpload(null);
    if (!result.ok) {
      setImageError(result.error);
      return;
    }
    studioAudio.playChime();
    onUpdateVisuals({ ...visuals, avatarDataUrl: result.dataUrl });
    onToast("Portrait photo updated!");
  };

  const handleBgFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImageError(null);
    setBusyUpload("bg");
    const result = await processBackgroundImage(file);
    setBusyUpload(null);
    if (!result.ok) {
      setImageError(result.error);
      return;
    }
    studioAudio.playChime();
    onUpdateVisuals({ ...visuals, bgImageDataUrl: result.dataUrl });
    onToast("Custom background updated!");
  };

  const handleSubmitDetails = (e: React.FormEvent) => {
    e.preventDefault();
    studioAudio.playChime();
    onSaveProfile(draft);
    onClose();
  };

  const handleRotatePasscode = async () => {
    if (!currentPin.trim() || nextPin.trim().length < 6) {
      onToast("Enter your current passcode and a new 6+ character passcode.");
      return;
    }
    setPinBusy(true);
    const res = await changeOwnerPasscode(currentPin.trim(), nextPin.trim());
    setPinBusy(false);
    if (!res.ok) {
      onToast(res.error);
      return;
    }
    studioAudio.playChime();
    setCurrentPin("");
    setNextPin("");
    onToast("Host passcode updated!");
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editor-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h2 id="editor-modal-title" className="modal-title">
              Card Studio
            </h2>
            <p className="modal-sub">
              Changes publish live to <strong>card.michaellee.app</strong> so
              everyone who scans your QR immediately sees your updated look.
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close card studio"
          >
            <X size={18} />
          </button>
        </div>

        <div className="handoff-tabs" role="tablist">
          <button
            type="button"
            id="tab-studio-visuals"
            role="tab"
            aria-selected={activeTab === "visuals"}
            className={`handoff-tab-btn ${activeTab === "visuals" ? "is-active" : ""}`}
            onClick={() => {
              studioAudio.playClick();
              setActiveTab("visuals");
            }}
          >
            <Palette size={15} />
            Picture &amp; Background
          </button>
          <button
            type="button"
            id="tab-studio-details"
            role="tab"
            aria-selected={activeTab === "details"}
            className={`handoff-tab-btn ${activeTab === "details" ? "is-active" : ""}`}
            onClick={() => {
              studioAudio.playClick();
              setActiveTab("details");
            }}
          >
            <Pencil size={15} />
            Contact &amp; Bio
          </button>
        </div>

        {imageError && (
          <div className="studio-banner" role="alert">
            <span>{imageError}</span>
          </div>
        )}

        {/* ==================== TAB 1: PICTURE & BACKGROUND ==================== */}
        {activeTab === "visuals" && (
          <div className="handoff-form">
            {/* Portrait Picture Section */}
            <div className="studio-section-box">
              <div className="studio-section-head">
                <Camera size={15} color="#cfa15a" />
                <span>Card Picture / Portrait</span>
              </div>

              <div className="photo-upload-row">
                <div className="photo-thumb-preview">
                  {visuals.avatarDataUrl ? (
                    <img
                      src={visuals.avatarDataUrl}
                      alt="Uploaded portrait preview"
                    />
                  ) : (
                    <span className="photo-thumb-monogram">
                      {profile.monogram || "ML"}
                    </span>
                  )}
                </div>

                <div className="photo-upload-actions">
                  <button
                    type="button"
                    id="btn-upload-avatar"
                    className="btn-primary"
                    disabled={busyUpload === "avatar"}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    <Upload size={15} />
                    {busyUpload === "avatar"
                      ? "Processing..."
                      : visuals.avatarDataUrl
                        ? "Change Photo"
                        : "Upload Photo"}
                  </button>

                  {visuals.avatarDataUrl && (
                    <button
                      type="button"
                      id="btn-remove-avatar"
                      className="btn-secondary"
                      onClick={() => {
                        studioAudio.playClick();
                        onUpdateVisuals({ ...visuals, avatarDataUrl: null });
                        onToast("Switched back to animated Principal's Crest");
                      }}
                    >
                      <Trash2 size={14} />
                      Use Crest
                    </button>
                  )}

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={(e) => void handleAvatarFile(e)}
                  />
                </div>
              </div>

              <div className="field-group" style={{ marginTop: 6 }}>
                <span className="field-label">Portrait Frame</span>
                <div className="met-chips-row">
                  {AVATAR_FRAMES.map((frame) => (
                    <button
                      key={frame.id}
                      type="button"
                      className={`met-chip ${
                        visuals.avatarFrame === frame.id ? "is-selected" : ""
                      }`}
                      onClick={() => {
                        studioAudio.playClick();
                        onUpdateVisuals({ ...visuals, avatarFrame: frame.id });
                      }}
                    >
                      {frame.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Living Animated Background Section */}
            <div className="studio-section-box">
              <div className="studio-section-head">
                <Sparkles size={15} color="#00962b" />
                <span>Living Animated Background</span>
              </div>

              <div className="visual-option-grid">
                {BACKGROUND_SCENES.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    id={`btn-scene-${sc.id}`}
                    className={`visual-choice-card ${
                      visuals.bgScene === sc.id ? "is-active" : ""
                    }`}
                    onClick={() => {
                      studioAudio.playClick();
                      onUpdateVisuals({ ...visuals, bgScene: sc.id });
                    }}
                  >
                    <strong>{sc.label}</strong>
                    <span>{sc.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Collector Card Finish */}
            <div className="studio-section-box">
              <div className="studio-section-head">
                <Palette size={15} color="#cfa15a" />
                <span>Card Surface Finish</span>
              </div>

              <div className="visual-option-grid">
                {CARD_SURFACES.map((sf) => (
                  <button
                    key={sf.id}
                    type="button"
                    id={`btn-surface-${sf.id}`}
                    className={`visual-choice-card ${
                      visuals.cardSurface === sf.id ? "is-active" : ""
                    }`}
                    onClick={() => {
                      studioAudio.playClick();
                      onUpdateVisuals({ ...visuals, cardSurface: sf.id });
                    }}
                  >
                    <strong>{sf.label}</strong>
                    <span>{sf.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Background Photo */}
            <div className="studio-section-box">
              <div className="studio-section-head">
                <ImageIcon size={15} color="#cfa15a" />
                <span>Custom Background Image</span>
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  id="btn-upload-bg"
                  className="btn-secondary"
                  disabled={busyUpload === "bg"}
                  onClick={() => bgInputRef.current?.click()}
                >
                  <Upload size={15} />
                  {busyUpload === "bg"
                    ? "Processing..."
                    : visuals.bgImageDataUrl
                      ? "Change Background Photo"
                      : "Upload Background Photo"}
                </button>

                {visuals.bgImageDataUrl && (
                  <button
                    type="button"
                    id="btn-remove-bg"
                    className="btn-secondary"
                    onClick={() => {
                      studioAudio.playClick();
                      onUpdateVisuals({ ...visuals, bgImageDataUrl: null });
                      onToast("Cleared custom background photo");
                    }}
                  >
                    <Trash2 size={14} />
                    Remove Photo
                  </button>
                )}

                <input
                  ref={bgInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => void handleBgFile(e)}
                />
              </div>

              {visuals.bgImageDataUrl && (
                <div className="field-group" style={{ marginTop: 8 }}>
                  <label htmlFor="bg-dim-slider" className="field-label">
                    Background Soften / Dim ({Math.round(visuals.bgDimOpacity * 100)}%)
                  </label>
                  <input
                    id="bg-dim-slider"
                    type="range"
                    min={0.2}
                    max={0.85}
                    step={0.05}
                    value={visuals.bgDimOpacity}
                    onChange={(e) =>
                      onUpdateVisuals({
                        ...visuals,
                        bgDimOpacity: Number(e.target.value),
                      })
                    }
                  />
                </div>
              )}
            </div>

            <div className="modal-footer-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  studioAudio.playClick();
                  onUpdateVisuals(DEFAULT_VISUALS);
                  onToast("Restored default look & scene");
                }}
              >
                <RotateCcw size={15} />
                Reset Look
              </button>

              <button type="button" className="btn-primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        )}

        {/* ==================== TAB 2: CONTACT & STATS ==================== */}
        {activeTab === "details" && (
          <form className="handoff-form" onSubmit={handleSubmitDetails}>
            <div className="editor-grid">
              <div className="field-group">
                <label htmlFor="edit-fullname" className="field-label">
                  Full Name
                </label>
                <input
                  id="edit-fullname"
                  className="studio-input"
                  value={draft.fullName}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      fullName: e.target.value,
                    })
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="edit-monogram" className="field-label">
                  Crest Monogram
                </label>
                <input
                  id="edit-monogram"
                  className="studio-input"
                  maxLength={3}
                  value={draft.monogram}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      monogram: e.target.value,
                    })
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="edit-role" className="field-label">
                  Role / Title
                </label>
                <input
                  id="edit-role"
                  className="studio-input"
                  value={draft.roleTitle}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      roleTitle: e.target.value,
                    })
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="edit-school" className="field-label">
                  School Name
                </label>
                <input
                  id="edit-school"
                  className="studio-input"
                  value={draft.schoolName}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      schoolName: e.target.value,
                    })
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="edit-location" className="field-label">
                  Office / Campus Location (Optional)
                </label>
                <input
                  id="edit-location"
                  className="studio-input"
                  placeholder="e.g., Main Office (or leave blank)"
                  value={draft.locationLabel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      locationLabel: e.target.value,
                    })
                  }
                />
              </div>

              <div className="field-group">
                <label htmlFor="edit-tagline" className="field-label">
                  Motto / Tagline (Optional)
                </label>
                <input
                  id="edit-tagline"
                  className="studio-input"
                  placeholder="e.g., Curiosity, Kindness & Craft"
                  value={draft.campusTagline}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      campusTagline: e.target.value,
                    })
                  }
                />
              </div>

              <div className="field-group editor-full">
                <label htmlFor="edit-note-school" className="field-label">
                  School &amp; Families Quote
                </label>
                <textarea
                  id="edit-note-school"
                  className="studio-textarea"
                  value={draft.editionNotes.school}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      editionNotes: {
                        ...draft.editionNotes,
                        school: e.target.value,
                      },
                    })
                  }
                />
              </div>

              <div className="field-group editor-full">
                <label htmlFor="edit-note-work" className="field-label">
                  Work &amp; Educators Quote
                </label>
                <textarea
                  id="edit-note-work"
                  className="studio-textarea"
                  value={draft.editionNotes.work}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      editionNotes: {
                        ...draft.editionNotes,
                        work: e.target.value,
                      },
                    })
                  }
                />
              </div>

              <div className="field-group editor-full">
                <label htmlFor="edit-note-personal" className="field-label">
                  Personal &amp; Friends Quote
                </label>
                <textarea
                  id="edit-note-personal"
                  className="studio-textarea"
                  value={draft.editionNotes.personal}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      isSampleData: false,
                      editionNotes: {
                        ...draft.editionNotes,
                        personal: e.target.value,
                      },
                    })
                  }
                />
              </div>

              {(Object.keys(FIELD_METADATA) as ContactFieldKey[]).map((key) => (
                <div
                  key={key}
                  className={`field-group ${
                    key === "coffeeNote" ? "editor-full" : ""
                  }`}
                >
                  <label htmlFor={`edit-field-${key}`} className="field-label">
                    {FIELD_METADATA[key].label}
                  </label>
                  <input
                    id={`edit-field-${key}`}
                    className="studio-input"
                    value={draft.fields[key]}
                    onChange={(e) => updateField(key, e.target.value)}
                  />
                </div>
              ))}
            </div>

            <div className="studio-section-box" style={{ marginTop: 6 }}>
              <div className="studio-section-head">
                <KeyRound size={15} color="#cfa15a" />
                <span>Change Host Passcode</span>
              </div>
              <div className="editor-grid">
                <input
                  type="password"
                  className="studio-input"
                  placeholder="Current passcode"
                  aria-label="Current host passcode"
                  value={currentPin}
                  onChange={(e) => setCurrentPin(e.target.value)}
                />
                <input
                  type="password"
                  className="studio-input"
                  placeholder="New passcode (6+ chars)"
                  aria-label="New host passcode"
                  value={nextPin}
                  onChange={(e) => setNextPin(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn-secondary"
                disabled={pinBusy}
                onClick={() => void handleRotatePasscode()}
              >
                {pinBusy ? "Updating..." : "Update Passcode"}
              </button>
            </div>

            <div className="modal-footer-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  studioAudio.playClick();
                  setDraft(SAMPLE_PROFILE);
                  onResetAll();
                }}
              >
                <RotateCcw size={15} />
                Reset Sample Data
              </button>

              <button type="submit" className="btn-primary">
                Save &amp; Publish Live
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

/* ==========================================================================
   Connections Pocket Modal ("Where We Met" Local Notebook)
   ========================================================================== */

interface ConnectionsPocketModalProps {
  connections: SavedConnection[];
  onDelete: (id: string) => void;
  onImport: (imported: SavedConnection[]) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const ConnectionsPocketModal: React.FC<ConnectionsPocketModalProps> = ({
  connections,
  onDelete,
  onImport,
  onClose,
  onToast,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const filtered = connections.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.whereWeMet.toLowerCase().includes(q) ||
      c.note.toLowerCase().includes(q)
    );
  });

  const handleExportJson = () => {
    const payload = JSON.stringify(
      { exportedAt: new Date().toISOString(), connections },
      null,
      2
    );
    downloadTextFile(
      "where-we-met-backup.json",
      payload,
      "application/json;charset=utf-8"
    );
    studioAudio.playChime();
    onToast("Exported local backup (.json)");
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedConnections(String(reader.result || ""));
      if (!parsed) {
        onToast("Could not read that JSON backup file.");
        return;
      }
      studioAudio.playChime();
      onImport(parsed);
      onToast(`Imported ${parsed.length} saved connection(s).`);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pocket-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h2 id="pocket-modal-title" className="modal-title">
              Where We Met · Pocket
            </h2>
            <p className="modal-sub">
              Stored privately on this device only—never sent to any server.
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close connections pocket"
          >
            <X size={18} />
          </button>
        </div>

        {connections.length > 0 && (
          <input
            type="search"
            className="studio-input"
            placeholder="Search by name, event, or note..."
            aria-label="Search saved connections"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}

        {filtered.length === 0 ? (
          <div className="empty-pocket-state">
            <BookOpen size={28} color="#cfa15a" />
            <h3>
              {connections.length === 0
                ? "Your pocket notebook is empty"
                : "No matching notes"}
            </h3>
            <p>
              {connections.length === 0
                ? "Flip the card to log someone you met today, or import a saved JSON backup."
                : "Try another name or event keyword."}
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map((conn) => (
              <article key={conn.id} className="connection-card">
                <div className="connection-top">
                  <span className="connection-name">{conn.name}</span>
                  <span className="sample-tag">
                    {EDITIONS[conn.edition].shortLabel}
                  </span>
                </div>
                <div className="connection-meta">
                  <strong>Met:</strong> {conn.whereWeMet}
                  {conn.contact ? ` · ${conn.contact}` : ""}
                </div>
                {conn.note && (
                  <div className="connection-meta">“{conn.note}”</div>
                )}
                <div className="connection-actions">
                  <button
                    type="button"
                    className="dock-utility-btn"
                    onClick={() => {
                      const vcf = buildConnectionVCard(conn);
                      downloadTextFile(
                        `${conn.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "person"}.vcf`,
                        vcf,
                        "text/vcard;charset=utf-8"
                      );
                      studioAudio.playChime();
                      onToast(`Downloaded .vcf for ${conn.name}`);
                    }}
                  >
                    <UserPlus size={13} />
                    Save .vcf
                  </button>
                  <button
                    type="button"
                    className="dock-utility-btn"
                    onClick={() => {
                      studioAudio.playClick();
                      onDelete(conn.id);
                    }}
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="modal-footer-actions">
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-secondary"
              disabled={connections.length === 0}
              onClick={handleExportJson}
            >
              <Download size={15} />
              Export JSON
            </button>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={15} />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              style={{ display: "none" }}
              onChange={handleImportFile}
            />
          </div>

          <button type="button" className="btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
