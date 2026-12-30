import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Download,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import { EDITIONS, FIELD_METADATA, SAMPLE_PROFILE } from "../data/sampleProfile";
import type {
  CardProfile,
  ContactFieldKey,
  SavedConnection,
} from "../types/card";
import { studioAudio } from "../utils/sound";
import { parseImportedConnections } from "../utils/storage";
import { buildConnectionVCard, downloadTextFile } from "../utils/vcard";

/* ==========================================================================
   Profile Studio Editor Modal
   ========================================================================== */

interface ProfileEditorModalProps {
  profile: CardProfile;
  onSave: (updated: CardProfile) => void;
  onResetSample: () => void;
  onClose: () => void;
}

export const ProfileEditorModal: React.FC<ProfileEditorModalProps> = ({
  profile,
  onSave,
  onResetSample,
  onClose,
}) => {
  const [draft, setDraft] = useState<CardProfile>(profile);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    studioAudio.playChime();
    onSave(draft);
    onClose();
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
              Customize Card Details
            </h2>
            <p className="modal-sub">
              Changes save right in this browser’s local storage for testing. To
              update the public card for everyone who scans your QR, edit{" "}
              <code>src/data/sampleProfile.ts</code>.
            </p>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close card editor"
          >
            <X size={18} />
          </button>
        </div>

        <form className="handoff-form" onSubmit={handleSubmit}>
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

          <div className="modal-footer-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                studioAudio.playClick();
                setDraft(SAMPLE_PROFILE);
                onResetSample();
              }}
            >
              <RotateCcw size={15} />
              Reset Sample Data
            </button>

            <button type="submit" className="btn-primary">
              Save Local Preview
            </button>
          </div>
        </form>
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
