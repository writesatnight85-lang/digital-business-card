import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import {
  DEFAULT_VISIBILITY,
  EDITIONS,
  SAMPLE_PROFILE,
  isValidEdition,
} from "./data/sampleProfile";
import type {
  CardProfile,
  ContactFieldKey,
  EditionId,
  FieldVisibilityMap,
  SavedConnection,
  ThemeMode,
} from "./types/card";
import { studioAudio } from "./utils/sound";
import {
  applyThemeToDocument,
  clearCorruptedStorage,
  loadConnections,
  loadPreferences,
  loadProfile,
  loadVisibility,
  resetProfileStorage,
  saveConnections,
  savePreferences,
  saveProfile,
  saveVisibility,
} from "./utils/storage";
import { BusinessCard } from "./components/BusinessCard";
import { HostDock } from "./components/HostDock";
import {
  ConnectionsPocketModal,
  ProfileEditorModal,
} from "./components/Modals";

function readInitialUrlEdition(): { edition: EditionId | null; visitorUrl: boolean } {
  if (typeof window === "undefined") return { edition: null, visitorUrl: false };
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("v");
  if (isValidEdition(raw)) {
    return { edition: raw, visitorUrl: true };
  }
  return { edition: null, visitorUrl: false };
}

export const App: React.FC = () => {
  const urlInit = readInitialUrlEdition();

  const [prefsResult] = useState(() => loadPreferences());
  const [profileResult] = useState(() => loadProfile());
  const [visibilityResult] = useState(() => loadVisibility());
  const [connectionsResult] = useState(() => loadConnections());

  const [theme, setTheme] = useState<ThemeMode>(prefsResult.value.theme);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    prefsResult.value.soundEnabled
  );
  const [edition, setEdition] = useState<EditionId>(
    urlInit.edition ?? prefsResult.value.lastEdition
  );
  const [isVisitorMode, setIsVisitorMode] = useState<boolean>(urlInit.visitorUrl);
  const [isPreviewingVisitor, setIsPreviewingVisitor] = useState<boolean>(false);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);

  const [profile, setProfile] = useState<CardProfile>(profileResult.value);
  const [visibility, setVisibility] = useState<FieldVisibilityMap>(
    visibilityResult.value
  );
  const [connections, setConnections] = useState<SavedConnection[]>(
    connectionsResult.value
  );

  const [storageCorrupted, setStorageCorrupted] = useState<boolean>(
    prefsResult.corrupted ||
      profileResult.corrupted ||
      visibilityResult.corrupted ||
      connectionsResult.corrupted
  );
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  const [editorOpen, setEditorOpen] = useState(false);
  const [pocketOpen, setPocketOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync theme & audio engine
  useEffect(() => {
    applyThemeToDocument(theme);
    studioAudio.setEnabled(soundEnabled);
    savePreferences({ theme, soundEnabled, lastEdition: edition });
  }, [theme, soundEnabled, edition]);

  // Online / offline detection
  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  // Auto-hide toast
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const handleToggleTheme = () => {
    studioAudio.playClick();
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    studioAudio.setEnabled(next);
    setSoundEnabled(next);
    if (next) {
      studioAudio.playClick();
      showToast("Studio sound effects on");
    } else {
      showToast("Studio sound effects muted");
    }
  };

  const handleFlipToggle = () => {
    studioAudio.playFlip();
    setIsFlipped((prev) => !prev);
  };

  const handleSelectEdition = (nextEdition: EditionId) => {
    setEdition(nextEdition);
    showToast(`Switched to ${EDITIONS[nextEdition].label}`);
  };

  const handleToggleField = (field: ContactFieldKey) => {
    setVisibility((prev) => {
      const current = prev[edition];
      const exists = current.includes(field);
      const updatedEditionFields = exists
        ? current.filter((k) => k !== field)
        : [...current, field];
      const nextMap: FieldVisibilityMap = {
        ...prev,
        [edition]: updatedEditionFields,
      };
      saveVisibility(nextMap);
      return nextMap;
    });
  };

  const handleSaveProfile = (updated: CardProfile) => {
    setProfile(updated);
    saveProfile(updated);
    showToast("Saved card edits to this browser");
  };

  const handleResetSample = () => {
    resetProfileStorage();
    setProfile(SAMPLE_PROFILE);
    setVisibility(DEFAULT_VISIBILITY);
    showToast("Restored sample card defaults");
  };

  const handleSaveConnection = (
    input: Omit<SavedConnection, "id" | "createdAt">
  ) => {
    const entry: SavedConnection = {
      ...input,
      id: `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    setConnections((prev) => {
      const next = [entry, ...prev];
      saveConnections(next);
      return next;
    });
  };

  const handleDeleteConnection = (id: string) => {
    setConnections((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveConnections(next);
      return next;
    });
    showToast("Removed connection from pocket");
  };

  const handleImportConnections = (imported: SavedConnection[]) => {
    setConnections((prev) => {
      const existingIds = new Set(prev.map((c) => c.id));
      const merged = [
        ...imported.filter((c) => !existingIds.has(c.id)),
        ...prev,
      ];
      saveConnections(merged);
      return merged;
    });
  };

  const handleRecoverStorage = () => {
    clearCorruptedStorage();
    setProfile(SAMPLE_PROFILE);
    setVisibility(DEFAULT_VISIBILITY);
    setConnections([]);
    setStorageCorrupted(false);
    showToast("Reset corrupted local data cleanly");
  };

  const enterVisitorPreview = () => {
    studioAudio.playFlip();
    setIsFlipped(false);
    setIsPreviewingVisitor(true);
    setIsVisitorMode(true);
  };

  const exitVisitorPreview = () => {
    studioAudio.playClick();
    setIsFlipped(false);
    setIsPreviewingVisitor(false);
    setIsVisitorMode(false);
    if (typeof window !== "undefined" && window.location.search.includes("v=")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  };

  const activeVisibleFields = isVisitorMode && !isPreviewingVisitor
    ? EDITIONS[edition].defaultVisibleFields
    : visibility[edition];

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div className="studio-brand-mark">
          <span className="studio-brand-dot" aria-hidden="true" />
          <span className="studio-brand-label">
            {profile.schoolName} · Studio Card
          </span>
        </div>

        <div className="studio-header-actions">
          <button
            type="button"
            id="btn-toggle-sound"
            className="icon-pill-btn"
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? "Mute sound effects" : "Unmute sound effects"}
            onClick={handleToggleSound}
          >
            {soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            <span className="btn-label-desktop">
              {soundEnabled ? "Sound" : "Muted"}
            </span>
          </button>

          <button
            type="button"
            id="btn-toggle-theme"
            className="icon-pill-btn"
            aria-label={
              theme === "dark" ? "Switch to light paper theme" : "Switch to dark studio theme"
            }
            onClick={handleToggleTheme}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            <span className="btn-label-desktop">
              {theme === "dark" ? "Light" : "Dark"}
            </span>
          </button>
        </div>
      </header>

      {isOffline && (
        <div className="studio-banner" role="status">
          <span className="studio-banner-content">
            <WifiOff size={16} color="#cfa15a" />
            Offline mode — QR codes, vCard downloads, and local notes still work.
          </span>
        </div>
      )}

      {storageCorrupted && (
        <div className="studio-banner" role="alert">
          <span className="studio-banner-content">
            <AlertTriangle size={16} color="#cfa15a" />
            Saved browser data looked corrupted, so sample defaults were loaded.
          </span>
          <button
            type="button"
            className="studio-banner-btn"
            onClick={handleRecoverStorage}
          >
            Clean Reset
          </button>
        </div>
      )}

      {isVisitorMode && (
        <div id="visitor-context-banner" className="visitor-greeting-strip">
          <span>
            {isPreviewingVisitor ? (
              <>
                <strong>Visitor Preview:</strong> What someone sees after scanning your{" "}
                <strong>{EDITIONS[edition].label}</strong> QR.
              </>
            ) : (
              <>
                Shared with you · <strong>{EDITIONS[edition].label}</strong> Card
              </>
            )}
          </span>
          {isPreviewingVisitor && (
            <button
              type="button"
              id="btn-exit-visitor-preview"
              className="studio-banner-btn"
              onClick={exitVisitorPreview}
            >
              <ArrowLeft size={13} style={{ marginRight: 4, verticalAlign: "-2px" }} />
              Back to Host
            </button>
          )}
        </div>
      )}

      <main style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
        <BusinessCard
          profile={profile}
          edition={edition}
          visibleFields={activeVisibleFields}
          isVisitorMode={isVisitorMode}
          isFlipped={isFlipped}
          onFlipToggle={handleFlipToggle}
          onPreviewVisitor={enterVisitorPreview}
          onSaveConnection={handleSaveConnection}
          onToast={showToast}
        />

        {!isVisitorMode && (
          <HostDock
            edition={edition}
            visibleFields={visibility[edition]}
            savedCount={connections.length}
            onSelectEdition={handleSelectEdition}
            onToggleField={handleToggleField}
            onOpenEditor={() => {
              studioAudio.playClick();
              setEditorOpen(true);
            }}
            onOpenPocket={() => {
              studioAudio.playClick();
              setPocketOpen(true);
            }}
            onEnterVisitorPreview={enterVisitorPreview}
          />
        )}
      </main>

      <footer className="studio-footer">
        <span>Zero trackers · Local-first privacy</span>
        {isVisitorMode && !isPreviewingVisitor ? (
          <button
            type="button"
            id="btn-owner-controls-link"
            className="footer-link-btn"
            onClick={exitVisitorPreview}
          >
            Card Owner Controls
          </button>
        ) : (
          <span>cardmichaelleeapp.michaellee.app</span>
        )}
      </footer>

      {editorOpen && (
        <ProfileEditorModal
          profile={profile}
          onSave={handleSaveProfile}
          onResetSample={handleResetSample}
          onClose={() => setEditorOpen(false)}
        />
      )}

      {pocketOpen && (
        <ConnectionsPocketModal
          connections={connections}
          onDelete={handleDeleteConnection}
          onImport={handleImportConnections}
          onClose={() => setPocketOpen(false)}
          onToast={showToast}
        />
      )}

      {toast && (
        <div className="studio-toast" role="status" aria-live="polite">
          <CheckCircle2 size={16} color="#00962b" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};

export default App;
