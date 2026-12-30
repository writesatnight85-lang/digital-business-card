import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Eye,
  Lock,
  Moon,
  Palette,
  Sun,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import {
  DEFAULT_VISIBILITY,
  DEFAULT_VISUALS,
  EDITIONS,
  SAMPLE_PROFILE,
  isValidEdition,
} from "./data/sampleProfile";
import type {
  CardProfile,
  CardVisuals,
  ContactFieldKey,
  EditionId,
  FieldVisibilityMap,
  SavedConnection,
  ThemeMode,
} from "./types/card";
import {
  fetchOwnerState,
  fetchOwnerStatus,
  fetchVisitorCard,
  logoutOwner,
  publishOwnerState,
} from "./utils/api";
import { studioAudio } from "./utils/sound";
import {
  applyThemeToDocument,
  clearCorruptedStorage,
  loadConnections,
  loadPreferences,
  loadProfile,
  loadVisibility,
  loadVisuals,
  resetProfileStorage,
  resetVisualsStorage,
  saveConnections,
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
import { OwnerGate } from "./components/OwnerGate";

function readRouteMode(): { isHostRoute: boolean; urlEdition: EditionId } {
  if (typeof window === "undefined") {
    return { isHostRoute: false, urlEdition: "school" };
  }
  const cleanPath = window.location.pathname.replace(/\/+$/, "").toLowerCase();
  const isHostRoute = cleanPath === "/host";
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("v");
  const urlEdition: EditionId = isValidEdition(raw) ? raw : "school";
  return { isHostRoute, urlEdition };
}

export const App: React.FC = () => {
  const { isHostRoute, urlEdition } = readRouteMode();

  const [prefsResult] = useState(() => loadPreferences());
  const [profileResult] = useState(() => loadProfile());
  const [visibilityResult] = useState(() => loadVisibility());
  const [connectionsResult] = useState(() => loadConnections());
  const [visualsResult] = useState(() => loadVisuals());

  const [theme, setTheme] = useState<ThemeMode>(prefsResult.value.theme);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(
    prefsResult.value.soundEnabled
  );
  const [edition, setEdition] = useState<EditionId>(
    isHostRoute ? prefsResult.value.lastEdition : urlEdition
  );
  const [isPreviewingVisitor, setIsPreviewingVisitor] = useState<boolean>(false);
  const [hostStep, setHostStep] = useState<"select" | "confirm">("select");
  const [isFlipped, setIsFlipped] = useState<boolean>(false);

  // Visitor mode starts strictly with filtered safe edition fields (never leaks hidden fields)
  const [profile, setProfile] = useState<CardProfile>(() =>
    isHostRoute ? profileResult.value : SAMPLE_PROFILE
  );
  const [visibility, setVisibility] = useState<FieldVisibilityMap>(() =>
    isHostRoute ? visibilityResult.value : DEFAULT_VISIBILITY
  );
  const [visitorVisibleFields, setVisitorVisibleFields] = useState<ContactFieldKey[]>(
    () => EDITIONS[urlEdition].defaultVisibleFields
  );
  const [visuals, setVisuals] = useState<CardVisuals>(() =>
    isHostRoute ? visualsResult.value : DEFAULT_VISUALS
  );
  const [connections, setConnections] = useState<SavedConnection[]>(
    connectionsResult.value
  );

  // Host authentication & live publishing state (used ONLY on /host)
  const [ownerAuthState, setOwnerAuthState] = useState<
    "checking" | "locked" | "setup" | "unlocked"
  >(isHostRoute ? "checking" : "locked");
  const [publishStatus, setPublishStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const [storageCorrupted, setStorageCorrupted] = useState<boolean>(
    prefsResult.corrupted ||
      (isHostRoute &&
        (profileResult.corrupted ||
          visibilityResult.corrupted ||
          visualsResult.corrupted)) ||
      connectionsResult.corrupted
  );
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== "undefined" ? !navigator.onLine : false
  );

  const [editorTab, setEditorTab] = useState<"visuals" | "details" | null>(null);
  const [pocketOpen, setPocketOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync theme & audio engine
  useEffect(() => {
    applyThemeToDocument(theme);
    studioAudio.setEnabled(soundEnabled);
    savePreferences({ theme, soundEnabled, lastEdition: edition });
  }, [theme, soundEnabled, edition]);

  // Visitor route: load published card look + server-filtered fields from /api/card
  useEffect(() => {
    if (isHostRoute) return;
    let cancelled = false;
    void fetchVisitorCard(urlEdition).then((data) => {
      if (cancelled || !data) return;
      setProfile(data.profile);
      setVisuals(data.visuals);
      setVisitorVisibleFields(data.visibleFields);
    });
    return () => {
      cancelled = true;
    };
  }, [isHostRoute, urlEdition]);

  // Host route: verify Cloudflare Worker session cookie
  const loadAuthenticatedHostData = async () => {
    const stateData = await fetchOwnerState();
    if (stateData) {
      setProfile(stateData.profile);
      setVisibility(stateData.visibility);
      setVisuals(stateData.visuals);
      saveProfile(stateData.profile);
      saveVisibility(stateData.visibility);
      saveVisuals(stateData.visuals);
    }
    setOwnerAuthState("unlocked");
  };

  useEffect(() => {
    if (!isHostRoute) return;
    let cancelled = false;
    void fetchOwnerStatus().then((status) => {
      if (cancelled) return;
      if (!status) {
        // Offline or local vite dev without Worker API
        setOwnerAuthState("locked");
        return;
      }
      if (!status.configured) {
        setOwnerAuthState("setup");
      } else if (status.authenticated) {
        void loadAuthenticatedHostData();
      } else {
        setOwnerAuthState("locked");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isHostRoute]);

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

  const syncLiveToCloud = async (
    nextProfile: CardProfile,
    nextVisibility: FieldVisibilityMap,
    nextVisuals: CardVisuals,
    successToast?: string
  ) => {
    setPublishStatus("saving");
    const res = await publishOwnerState({
      profile: nextProfile,
      visibility: nextVisibility,
      visuals: nextVisuals,
    });
    if (!res.ok) {
      setPublishStatus("error");
      showToast(res.error);
      return;
    }
    setPublishStatus("saved");
    if (successToast) showToast(successToast);
  };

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

  const handleSelectEdition = (nextEdition: EditionId, autoAdvance: boolean) => {
    setEdition(nextEdition);
    setIsFlipped(false);
    if (autoAdvance) {
      studioAudio.playFlip();
      setHostStep("confirm");
    }
  };

  const handleProceedToConfirm = () => {
    studioAudio.playFlip();
    setIsFlipped(false);
    setHostStep("confirm");
  };

  const handleBackToSelect = () => {
    studioAudio.playFlip();
    setIsFlipped(false);
    setHostStep("select");
  };

  const handleToggleField = (field: ContactFieldKey) => {
    const current = visibility[edition];
    const exists = current.includes(field);
    const updatedEditionFields = exists
      ? current.filter((k) => k !== field)
      : [...current, field];
    const nextMap: FieldVisibilityMap = {
      ...visibility,
      [edition]: updatedEditionFields,
    };
    setVisibility(nextMap);
    saveVisibility(nextMap);
    void syncLiveToCloud(profile, nextMap, visuals);
  };

  const handleSaveProfile = (updated: CardProfile) => {
    setProfile(updated);
    saveProfile(updated);
    void syncLiveToCloud(updated, visibility, visuals, "Published live to card.michaellee.app!");
  };

  const handleUpdateWhereWeMet = (place: string) => {
    const updated: CardProfile = {
      ...profile,
      fields: {
        ...profile.fields,
        coffeeNote: place,
      },
    };
    setProfile(updated);
    saveProfile(updated);
    void syncLiveToCloud(updated, visibility, visuals, `Where We Met set to "${place}"`);
  };

  const handleUpdateVisuals = (updated: CardVisuals) => {
    setVisuals(updated);
    saveVisuals(updated);
    void syncLiveToCloud(profile, visibility, updated, "Published new look live!");
  };

  const handleResetAll = () => {
    resetProfileStorage();
    resetVisualsStorage();
    setProfile(SAMPLE_PROFILE);
    setVisibility(DEFAULT_VISIBILITY);
    setVisuals(DEFAULT_VISUALS);
    void syncLiveToCloud(
      SAMPLE_PROFILE,
      DEFAULT_VISIBILITY,
      DEFAULT_VISUALS,
      "Restored and published sample defaults"
    );
  };

  const handleLockHost = async () => {
    studioAudio.playClick();
    await logoutOwner();
    setEditorTab(null);
    setPocketOpen(false);
    setIsPreviewingVisitor(false);
    setOwnerAuthState("locked");
    showToast("Host Studio locked");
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
    setConnections([]);
    setStorageCorrupted(false);
    showToast("Reset corrupted local data cleanly");
  };

  // True Host Mode is ONLY active on /host AFTER Cloudflare Worker cookie auth!
  const isAuthenticatedHost = isHostRoute && ownerAuthState === "unlocked";
  const effectiveVisitorMode = !isAuthenticatedHost || isPreviewingVisitor;
  const activeVisibleFields = isAuthenticatedHost
    ? visibility[edition]
    : visitorVisibleFields;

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
              {isAuthenticatedHost
                ? "Principal Host Studio"
                : `${profile.schoolName} · Studio Card`}
            </span>
          </div>

          <div className="studio-header-actions">
            {isAuthenticatedHost && !isPreviewingVisitor && (
              <>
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

                <button
                  type="button"
                  id="btn-lock-host"
                  className="icon-pill-btn"
                  aria-label="Lock Host Studio"
                  onClick={() => void handleLockHost()}
                >
                  <Lock size={15} />
                  <span className="btn-label-desktop">Lock</span>
                </button>
              </>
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
              Offline mode — QR codes and vCard downloads still work.
            </span>
          </div>
        )}

        {storageCorrupted && (
          <div className="studio-banner" role="alert">
            <span className="studio-banner-content">
              <AlertTriangle size={16} color="#cfa15a" />
              Saved browser data looked corrupted, so defaults were loaded.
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

        {/* ==================== LOCKED /host GATE ==================== */}
        {isHostRoute && ownerAuthState === "checking" && (
          <main className="owner-gate-stage">
            <div className="owner-gate-card" style={{ textAlign: "center" }}>
              <p className="owner-gate-sub">Checking host session...</p>
            </div>
          </main>
        )}

        {isHostRoute &&
          (ownerAuthState === "locked" || ownerAuthState === "setup") && (
            <OwnerGate
              configured={ownerAuthState === "locked"}
              onUnlocked={() => void loadAuthenticatedHostData()}
            />
          )}

        {/* ==================== VISITOR CARD OR UNLOCKED HOST STUDIO ==================== */}
        {(!isHostRoute || isAuthenticatedHost) && (
          <>
            {isAuthenticatedHost && !isPreviewingVisitor && (
              <div id="host-publish-strip" className="visitor-greeting-strip">
                <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                  {publishStatus === "saving" ? (
                    <>
                      <CloudUpload size={15} color="#cfa15a" />
                      Publishing changes live...
                    </>
                  ) : (
                    <>
                      <Cloud size={15} color="#00962b" />
                      <strong>Owner Studio:</strong> Photo, background &amp; edits
                      publish live to visitors.
                    </>
                  )}
                </span>
              </div>
            )}

            {isAuthenticatedHost && isPreviewingVisitor && (
              <div id="visitor-context-banner" className="visitor-greeting-strip">
                <span>
                  <strong>Visitor Preview:</strong> Exactly what someone sees
                  after scanning your <strong>{EDITIONS[edition].label}</strong> QR.
                </span>
                <button
                  type="button"
                  id="btn-exit-visitor-preview"
                  className="studio-banner-btn"
                  onClick={() => {
                    studioAudio.playClick();
                    setIsFlipped(false);
                    setIsPreviewingVisitor(false);
                  }}
                >
                  <ArrowLeft
                    size={13}
                    style={{ marginRight: 4, verticalAlign: "-2px" }}
                  />
                  Back to Host
                </button>
              </div>
            )}

            <main style={{ display: "flex", flexDirection: "column", gap: 16, flex: 1 }}>
              {/* HOST STEP 1: Opening Card ("Who are you meeting?") */}
              {isAuthenticatedHost && !isPreviewingVisitor && hostStep === "select" ? (
                <div key="host-step-select" className="host-slide-pane is-from-left">
                  <HostDock
                    edition={edition}
                    visibleFields={visibility[edition]}
                    savedCount={connections.length}
                    whereWeMetValue={profile.fields.coffeeNote}
                    onUpdateWhereWeMet={handleUpdateWhereWeMet}
                    onSelectEdition={handleSelectEdition}
                    onProceedToConfirm={handleProceedToConfirm}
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
                    onEnterVisitorPreview={() => {
                      studioAudio.playFlip();
                      setIsFlipped(false);
                      setIsPreviewingVisitor(true);
                    }}
                  />
                </div>
              ) : (
                /* HOST STEP 2 (Confirm & Share) OR VISITOR CARD */
                <div
                  key={isAuthenticatedHost ? `host-step-confirm-${edition}` : "visitor-card"}
                  className={
                    isAuthenticatedHost && !isPreviewingVisitor
                      ? "host-slide-pane is-from-right"
                      : "host-slide-pane"
                  }
                >
                  {isAuthenticatedHost && !isPreviewingVisitor && (
                    <div id="host-confirm-nav" className="host-confirm-nav">
                      <button
                        type="button"
                        id="btn-host-back-select"
                        className="dock-utility-btn"
                        onClick={handleBackToSelect}
                      >
                        <ArrowLeft size={14} />
                        <span>Change Who</span>
                      </button>

                      <span className="host-step-caption">
                        Step 2 · Confirm &amp; Share
                      </span>

                      <button
                        type="button"
                        id="btn-confirm-visitor-preview"
                        className="dock-utility-btn"
                        onClick={() => {
                          studioAudio.playFlip();
                          setIsFlipped(false);
                          setIsPreviewingVisitor(true);
                        }}
                      >
                        <Eye size={14} />
                        <span>Visitor View</span>
                      </button>
                    </div>
                  )}

                  <BusinessCard
                    profile={profile}
                    visuals={visuals}
                    edition={edition}
                    visibleFields={activeVisibleFields}
                    isVisitorMode={effectiveVisitorMode}
                    isFlipped={isFlipped}
                    onFlipToggle={handleFlipToggle}
                    onPreviewVisitor={
                      isAuthenticatedHost
                        ? () => {
                            studioAudio.playFlip();
                            setIsFlipped(false);
                            setIsPreviewingVisitor(true);
                          }
                        : undefined
                    }
                    onOpenVisualStudio={
                      isAuthenticatedHost && !isPreviewingVisitor
                        ? () => {
                            studioAudio.playClick();
                            setEditorTab("visuals");
                          }
                        : undefined
                    }
                    onSaveConnection={handleSaveConnection}
                    onToast={showToast}
                  />
                </div>
              )}
            </main>
          </>
        )}

        <footer className="studio-footer">
          <span>Zero trackers · Privacy-first studio card</span>
          <span>card.michaellee.app</span>
        </footer>

        {isAuthenticatedHost && editorTab && (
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

        {isAuthenticatedHost && pocketOpen && (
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
