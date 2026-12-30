import React, { useState } from "react";
import {
  BookOpen,
  Eye,
  EyeOff,
  Palette,
  Pencil,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import {
  EDITIONS,
  EDITION_ORDER,
  FIELD_METADATA,
} from "../data/sampleProfile";
import type { ContactFieldKey, EditionId } from "../types/card";
import { studioAudio } from "../utils/sound";

interface HostDockProps {
  edition: EditionId;
  visibleFields: ContactFieldKey[];
  savedCount: number;
  onSelectEdition: (edition: EditionId) => void;
  onToggleField: (field: ContactFieldKey) => void;
  onOpenVisualStudio: () => void;
  onOpenEditor: () => void;
  onOpenPocket: () => void;
  onEnterVisitorPreview: () => void;
}

const ALL_FIELD_KEYS = Object.keys(FIELD_METADATA) as ContactFieldKey[];

export const HostDock: React.FC<HostDockProps> = ({
  edition,
  visibleFields,
  savedCount,
  onSelectEdition,
  onToggleField,
  onOpenVisualStudio,
  onOpenEditor,
  onOpenPocket,
  onEnterVisitorPreview,
}) => {
  const [showPrivacyToggles, setShowPrivacyToggles] = useState(false);
  const visibleSet = new Set(visibleFields);

  return (
    <section
      id="host-relationship-dock"
      className="host-dock"
      aria-label="Card owner sharing controls"
    >
      <div className="dock-header-row">
        <div className="dock-title-group">
          <Shield size={14} color="#00962b" />
          <span>Who are you meeting?</span>
        </div>

        <button
          type="button"
          id="btn-toggle-privacy-fields"
          className="dock-utility-btn"
          aria-expanded={showPrivacyToggles}
          onClick={() => {
            studioAudio.playClick();
            setShowPrivacyToggles((prev) => !prev);
          }}
        >
          <SlidersHorizontal size={14} />
          <span>{showPrivacyToggles ? "Hide Fields" : "Fine-Tune"}</span>
        </button>
      </div>

      <div className="dock-edition-grid" role="radiogroup" aria-label="Relationship edition">
        {EDITION_ORDER.map((id) => {
          const ed = EDITIONS[id];
          const isActive = id === edition;
          return (
            <button
              key={id}
              type="button"
              id={`edition-btn-${id}`}
              role="radio"
              aria-checked={isActive}
              className={`edition-switch-btn ${isActive ? "is-active" : ""} ${
                id === "personal" ? "is-personal" : ""
              }`}
              onClick={() => {
                studioAudio.playClick();
                onSelectEdition(id);
              }}
            >
              <span className="edition-switch-name">{ed.label}</span>
              <span className="edition-switch-hint">
                {id === "personal" ? "Shares personal cell" : "Hides personal cell"}
              </span>
            </button>
          );
        })}
      </div>

      {showPrivacyToggles && (
        <div id="privacy-toggles-panel" className="dock-privacy-drawer">
          <span className="field-label">
            Custom visibility for {EDITIONS[edition].label} (saved on this device)
          </span>
          <div className="privacy-toggle-grid">
            {ALL_FIELD_KEYS.map((key) => {
              const isOn = visibleSet.has(key);
              const meta = FIELD_METADATA[key];
              return (
                <button
                  key={key}
                  type="button"
                  className={`field-toggle-chip ${isOn ? "is-on" : ""}`}
                  aria-pressed={isOn}
                  onClick={() => {
                    studioAudio.playClick();
                    onToggleField(key);
                  }}
                >
                  {isOn ? <Eye size={13} /> : <EyeOff size={13} />}
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="dock-utility-row">
        <button
          type="button"
          id="btn-open-visual-studio"
          className="dock-utility-btn is-accent"
          onClick={onOpenVisualStudio}
        >
          <Palette size={14} />
          <span>Photo &amp; Bg</span>
        </button>

        <button
          type="button"
          id="btn-preview-visitor"
          className="dock-utility-btn"
          onClick={onEnterVisitorPreview}
        >
          <Eye size={14} />
          <span>Visitor View</span>
        </button>

        <button
          type="button"
          id="btn-open-editor"
          className="dock-utility-btn"
          onClick={onOpenEditor}
        >
          <Pencil size={14} />
          <span>Edit Info</span>
        </button>

        <button
          type="button"
          id="btn-open-pocket"
          className="dock-utility-btn"
          onClick={onOpenPocket}
        >
          <BookOpen size={14} />
          <span>Pocket ({savedCount})</span>
        </button>
      </div>
    </section>
  );
};
