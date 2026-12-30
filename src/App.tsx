import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Moon,
  Palette,
  Sun,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import {
  DEFAULT_GAME_STATE,
  DEFAULT_VISIBILITY,
  DEFAULT_VISUALS,
  EDITIONS,
  SAMPLE_PROFILE,
  computeCardRank,
  isValidEdition,
} from "./data/sampleProfile";
import type {
  CardGameState,
  CardProfile,
  CardVisuals,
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
  loadGameState,
  loadPreferences,
  loadProfile,
  loadVisibility,
  loadVisuals,
  resetProfileStorage,
  resetVisualsStorage,
  saveConnections,
  saveGameState,
  savePreferences,
  saveProfile,
  saveVisibility,
  saveVisuals,
} from "./utils/storage";
import { AmbientBackdrop } from "./components/AmbientBackdrop";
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
  const [visualsResult] = useState(() => loadVisuals());
  const [gameResult] = useState(() => loadGameState());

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
  const [visuals, setVisuals] = useState<CardVisuals>(visualsResult.value);
  const [gameState, setGameState] = useState<CardGameState>(gameResult.value);

  const [storageCorrupted, setStorageCorrupted] = useState<boolean>(
    prefsResult.corrupted ||
      profileResult.corrupted ||
      visibilityResult.corrupted ||
      connectionsResult.corrupted ||
      visualsResult.corrupted ||
      gameResult.corrupted
  );
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  const [editorTab, setEditorTab] = useState<"visuals" | "details" | null>(null);
  const [pocketOpen, setPocketOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    studioAudio.setEnabled(soundEnabled);
    savePreferences({ theme, soundEnabled, lastEdition: edition });
  }, [theme, soundEnabled, edition]);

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

  const handleGameAction = (
    kind: "highFive" | "stamp" | "copy" | "save" | "flip"
  ): boolean => {
    const xpAward =
      kind === "save" ? 15 : kind === "highFive" || kind === "stamp" ? 10 : 5;
    const prevLevel = computeCardRank(gameState.xp).level;
    const nextXp = gameState.xp + xpAward;
    const nextLevel = computeCardRank(nextXp).level;

    const updated: CardGameState = {
      xp: nextXp,
      highFives: gameState.highFives + (kind === "highFive" ? 1 : 0),
      stamps: gameState.stamps + (kind === "stamp" ? 1 : 0),
      flips: gameState.flips + (kind === "flip" ? 1 : 0),
    };
    setGameState(updated);
    saveGameState(updated);
    return nextLevel > prevLevel;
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

  const handleUpdateVisuals = (updated: CardVisuals) => {
    setVisuals(updated);
    const saved = saveVisuals(updated);
    if (!saved) {
      showToast("Image looks too large for browser storage—try a smaller photo.");
    }
  };

  const handleResetAll = () => {
    resetProfileStorage();
    resetVisualsStorage();
    setProfile(SAMPLE_PROFILE);
    setVisibility(DEFAULT_VISIBILITY);
    setVisuals(DEFAULT_VISUALS);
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
    setVisuals(DEFAULT_VISUALS);
    setGameState(DEFAULT_GAME_STATE);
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

  const activeVisibleFields =
    isVisitorMode && !isPreviewingVisitor
      ? EDITIONS[edition].defaultVisibleFields
      : visibility[edition];

  return (
    <>
      <AmbientBackdrop
        scene={visuals.bgScene}
        theme={theme}
        bgImageDataUrl={visuals.bgImageDataUrl}
        bgDimOpacity={visuals.bgDimOpacity}
      />

      <div className="studio-shell">
        <header className="studio-header">
          <div className="studio-brand-mark">
            <span className="studio-brand-dot" aria-hidden="true" />
            <span className="studio-brand-label">
              {profile.schoolName} · Studio Card
            </span>
          </div>

          <div className="studio-header-actions">
            {!isVisitorMode && (
              <button
                type="button"
                id="btn-header-studio"
                className="icon-pill-btn"
                aria-label="Edit picture and background"
                onClick={() => {
                  studioAudio.playClick();
                  setEditorTab("visuals");
                }}
              >
                <Palette size={15} />
                <span className="btn-label-desktop">Customize</span>
              </button>
            )}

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
                theme === "dark"
                  ? "Switch to light paper theme"
                  : "Switch to dark studio theme"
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
            visuals={visuals}
            gameState={gameState}
            edition={edition}
            visibleFields={activeVisibleFields}
            isVisitorMode={isVisitorMode}
            isFlipped={isFlipped}
            onFlipToggle={handleFlipToggle}
            onPreviewVisitor={enterVisitorPreview}
            onOpenVisualStudio={() => {
              studioAudio.playClick();
              setEditorTab("visuals");
            }}
            onGameAction={handleGameAction}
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
              onOpenVisualStudio={() => {
                studioAudio.playClick();
                setEditorTab("visuals");
              }}
              onOpenEditor={() => {
                studioAudio.playClick();
                setEditorTab("details");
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
            <span>card.michaellee.app</span>
          )}
        </footer>

        {editorTab && (
          <ProfileEditorModal
            initialTab={editorTab}
            profile={profile}
            visuals={visuals}
            onSaveProfile={handleSaveProfile}
            onUpdateVisuals={handleUpdateVisuals}
            onResetAll={handleResetAll}
            onClose={() => setEditorTab(null)}
            onToast={showToast}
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
    </>
  );
};

export default App;
