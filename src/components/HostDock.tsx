import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  MapPin,
  Palette,
  Pencil,
  Shield,
  SlidersHorizontal,
} from "lucide-react";
import {
  EDITIONS,
  EDITION_ORDER,
  FIELD_METADATA,
  PERSONAL_MET_PRESETS,
} from "../data/sampleProfile";
import type { ContactFieldKey, EditionId } from "../types/card";
import { studioAudio } from "../utils/sound";

interface HostDockProps {
  edition: EditionId;
  visibleFields: ContactFieldKey[];
  savedCount: number;
  whereWeMetValue: string;
  onUpdateWhereWeMet: (place: string) => void;
  onSelectEdition: (edition: EditionId, autoAdvance: boolean) => void;
  onProceedToConfirm: () => void;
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
  whereWeMetValue,
  onUpdateWhereWeMet,
  onSelectEdition,
  onProceedToConfirm,
  onToggleField,
  onOpenVisualStudio,
  onOpenEditor,
  onOpenPocket,
  onEnterVisitorPreview,
}) => {
  const [showPrivacyToggles, setShowPrivacyToggles] = useState(false);
  const [showPersonalPlaces, setShowPersonalPlaces] = useState(
    edition === "personal"
  );
  const [customPlace, setCustomPlace] = useState(whereWeMetValue);
  const visibleSet = new Set(visibleFields);

  useEffect(() => {
    setCustomPlace(whereWeMetValue);
  }, [whereWeMetValue]);

  const handleEditionTap = (id: EditionId) => {
    studioAudio.playClick();
    if (id === "personal") {
      setShowPersonalPlaces(true);
      onSelectEdition(id, false);
    } else {
      setShowPersonalPlaces(false);
      onSelectEdition(id, true);
    }
  };

  const handlePickPresetPlace = (place: string) => {
    studioAudio.playChime();
    setCustomPlace(place);
    onUpdateWhereWeMet(place);
    onProceedToConfirm();
  };

  const handleApplyCustomPlace = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customPlace.trim();
    if (!trimmed) {
      onProceedToConfirm();
      return;
    }
    studioAudio.playChime();
    onUpdateWhereWeMet(trimmed);
    onProceedToConfirm();
  };

  return (
    <section
      id="host-relationship-dock"
      className="host-dock host-opening-card"
      aria-label="Choose who you are meeting"
    >
      <div className="dock-header-row">
        <div className="dock-title-group">
          <Shield size={15} color="#00962b" />
          <span>Step 1 · Who are you meeting?</span>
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

      <p className="host-opening-subtitle">
        Pick who you’re connecting with—your card will slide in ready to confirm,
        text, or scan.
      </p>

      <div
        className="host-edition-stack"
        role="radiogroup"
        aria-label="Relationship edition"
      >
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
              className={`edition-switch-btn is-stack-row ${
                isActive ? "is-active" : ""
              } ${id === "personal" ? "is-personal" : ""}`}
              onClick={() => handleEditionTap(id)}
            >
              <div className="edition-row-text">
                <span className="edition-switch-name">{ed.label}</span>
                <span className="edition-switch-hint">
                  {id === "personal"
                    ? "Shares personal cell · pick where we met"
                    : "Hides personal cell · tap to continue"}
                </span>
              </div>
              <ArrowRight size={17} className="edition-row-arrow" />
            </button>
          );
        })}
      </div>

      {/* Personal & Friends: Pick "Where We Met" then slide right into Confirm & Share */}
      {(edition === "personal" || showPersonalPlaces) && (
        <div id="personal-where-we-met-picker" className="dock-privacy-drawer">
          <div className="dock-title-group">
            <MapPin size={14} color="#cfa15a" />
            <span>Where did you meet? (tap one to continue)</span>
          </div>

          <div className="met-chips-row">
            {PERSONAL_MET_PRESETS.map((place) => {
              const selected =
                whereWeMetValue.trim().toLowerCase() === place.toLowerCase();
              return (
                <button
                  key={place}
                  type="button"
                  className={`met-chip ${selected ? "is-selected" : ""}`}
                  aria-pressed={selected}
                  onClick={() => handlePickPresetPlace(place)}
                >
                  {place}
                </button>
              );
            })}
          </div>

          <form
            className="custom-place-row"
            onSubmit={handleApplyCustomPlace}
          >
            <input
              id="input-custom-where-we-met"
              type="text"
              className="studio-input"
              placeholder="Or type a custom place (e.g., Farmers Market)..."
              aria-label="Custom place where we met"
              maxLength={100}
              value={customPlace}
              onChange={(e) => setCustomPlace(e.target.value)}
            />
            <button
              type="submit"
              id="btn-apply-custom-place"
              className="btn-primary"
              style={{ minHeight: 44, padding: "0 14px", whiteSpace: "nowrap" }}
            >
              <Check size={15} />
              Continue
            </button>
          </form>
        </div>
      )}

      {showPrivacyToggles && (
        <div id="privacy-toggles-panel" className="dock-privacy-drawer">
          <span className="field-label">
            Custom visibility for {EDITIONS[edition].label}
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
