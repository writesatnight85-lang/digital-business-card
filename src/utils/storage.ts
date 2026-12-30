import {
  DEFAULT_GAME_STATE,
  DEFAULT_VISIBILITY,
  DEFAULT_VISUALS,
  FIELD_METADATA,
  SAMPLE_PROFILE,
  isValidEdition,
} from "../data/sampleProfile";
import type {
  AppPreferences,
  CardGameState,
  CardProfile,
  CardVisuals,
  ContactFieldKey,
  EditionId,
  FieldVisibilityMap,
  SavedConnection,
  ThemeMode,
} from "../types/card";

const KEYS = {
  theme: "ml_card_theme_v1",
  prefs: "ml_card_prefs_v1",
  profile: "ml_card_profile_v1",
  visibility: "ml_card_visibility_v1",
  connections: "ml_card_connections_v1",
  visuals: "ml_card_visuals_v1",
  game: "ml_card_game_v1",
} as const;

export interface StorageReadResult<T> {
  value: T;
  corrupted: boolean;
}

const VALID_FIELD_KEYS = new Set<string>(Object.keys(FIELD_METADATA));

function safeParseJson<T>(
  key: string,
  fallback: T,
  validate: (candidate: unknown) => candidate is T
): StorageReadResult<T> {
  if (typeof window === "undefined") {
    return { value: fallback, corrupted: false };
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return { value: fallback, corrupted: false };
    const parsed: unknown = JSON.parse(raw);
    if (validate(parsed)) {
      return { value: parsed, corrupted: false };
    }
    return { value: fallback, corrupted: true };
  } catch {
    return { value: fallback, corrupted: true };
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadPreferences(): StorageReadResult<AppPreferences> {
  const defaultPrefs: AppPreferences = {
    theme: "dark",
    soundEnabled: true,
    lastEdition: "school",
  };
  const result = safeParseJson<AppPreferences>(
    KEYS.prefs,
    defaultPrefs,
    (obj): obj is AppPreferences => {
      if (!obj || typeof obj !== "object") return false;
      const o = obj as Record<string, unknown>;
      return (
        (o.theme === "dark" || o.theme === "light") &&
        typeof o.soundEnabled === "boolean" &&
        isValidEdition(typeof o.lastEdition === "string" ? o.lastEdition : null)
      );
    }
  );
  return result;
}

export function savePreferences(prefs: AppPreferences): boolean {
  try {
    window.localStorage.setItem(KEYS.theme, prefs.theme);
  } catch {
    /* Ignore private mode */
  }
  return safeWriteJson(KEYS.prefs, prefs);
}

export function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", theme);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", theme === "dark" ? "#121714" : "#f3ede2");
  }
}

export function loadProfile(): StorageReadResult<CardProfile> {
  const res = safeParseJson<CardProfile>(
    KEYS.profile,
    SAMPLE_PROFILE,
    (obj): obj is CardProfile => {
      if (!obj || typeof obj !== "object") return false;
      const o = obj as Record<string, unknown>;
      return (
        typeof o.fullName === "string" &&
        typeof o.roleTitle === "string" &&
        typeof o.schoolName === "string" &&
        typeof o.fields === "object" &&
        o.fields !== null &&
        typeof o.editionNotes === "object" &&
        o.editionNotes !== null
      );
    }
  );
  // Ensure older saved profiles get default collector stats seamlessly
  if (!Array.isArray(res.value.stats) || res.value.stats.length === 0) {
    res.value = { ...res.value, stats: SAMPLE_PROFILE.stats };
  }
  return res;
}

export function loadVisuals(): StorageReadResult<CardVisuals> {
  return safeParseJson<CardVisuals>(
    KEYS.visuals,
    DEFAULT_VISUALS,
    (obj): obj is CardVisuals => {
      if (!obj || typeof obj !== "object") return false;
      const o = obj as Record<string, unknown>;
      return (
        (o.avatarDataUrl === null || typeof o.avatarDataUrl === "string") &&
        (o.avatarFrame === "seal" ||
          o.avatarFrame === "shield" ||
          o.avatarFrame === "polaroid") &&
        (o.bgScene === "fireflies" ||
          o.bgScene === "leaves" ||
          o.bgScene === "constellation" ||
          o.bgScene === "calm") &&
        (o.cardSurface === "studio" ||
          o.cardSurface === "velvet" ||
          o.cardSurface === "foil" ||
          o.cardSurface === "paper") &&
        (o.bgImageDataUrl === null || typeof o.bgImageDataUrl === "string") &&
        typeof o.bgDimOpacity === "number"
      );
    }
  );
}

export function saveVisuals(visuals: CardVisuals): boolean {
  return safeWriteJson(KEYS.visuals, visuals);
}

export function resetVisualsStorage(): void {
  try {
    window.localStorage.removeItem(KEYS.visuals);
  } catch {
    /* Ignore */
  }
}

export function loadGameState(): StorageReadResult<CardGameState> {
  return safeParseJson<CardGameState>(
    KEYS.game,
    DEFAULT_GAME_STATE,
    (obj): obj is CardGameState => {
      if (!obj || typeof obj !== "object") return false;
      const o = obj as Record<string, unknown>;
      return (
        typeof o.xp === "number" &&
        typeof o.highFives === "number" &&
        typeof o.stamps === "number" &&
        typeof o.flips === "number"
      );
    }
  );
}

export function saveGameState(game: CardGameState): boolean {
  return safeWriteJson(KEYS.game, game);
}

export function saveProfile(profile: CardProfile): boolean {
  return safeWriteJson(KEYS.profile, profile);
}

export function resetProfileStorage(): void {
  try {
    window.localStorage.removeItem(KEYS.profile);
    window.localStorage.removeItem(KEYS.visibility);
  } catch {
    /* Ignore */
  }
}

export function loadVisibility(): StorageReadResult<FieldVisibilityMap> {
  return safeParseJson<FieldVisibilityMap>(
    KEYS.visibility,
    DEFAULT_VISIBILITY,
    (obj): obj is FieldVisibilityMap => {
      if (!obj || typeof obj !== "object") return false;
      const o = obj as Record<string, unknown>;
      const editions: EditionId[] = ["school", "work", "personal"];
      return editions.every(
        (ed) =>
          Array.isArray(o[ed]) &&
          (o[ed] as unknown[]).every(
            (k) => typeof k === "string" && VALID_FIELD_KEYS.has(k)
          )
      );
    }
  );
}

export function saveVisibility(map: FieldVisibilityMap): boolean {
  return safeWriteJson(KEYS.visibility, map);
}

export function loadConnections(): StorageReadResult<SavedConnection[]> {
  return safeParseJson<SavedConnection[]>(
    KEYS.connections,
    [],
    (arr): arr is SavedConnection[] => {
      if (!Array.isArray(arr)) return false;
      return arr.every((item) => {
        if (!item || typeof item !== "object") return false;
        const c = item as Record<string, unknown>;
        return (
          typeof c.id === "string" &&
          typeof c.name === "string" &&
          typeof c.whereWeMet === "string" &&
          typeof c.createdAt === "string"
        );
      });
    }
  );
}

export function saveConnections(list: SavedConnection[]): boolean {
  return safeWriteJson(KEYS.connections, list);
}

export function clearCorruptedStorage(): void {
  if (typeof window === "undefined") return;
  try {
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* Ignore */
  }
}

export function parseImportedConnections(rawJson: string): SavedConnection[] | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const items = Array.isArray(parsed)
      ? parsed
      : parsed &&
          typeof parsed === "object" &&
          Array.isArray((parsed as { connections?: unknown }).connections)
        ? (parsed as { connections: unknown[] }).connections
        : null;

    if (!items) return null;

    const valid: SavedConnection[] = [];
    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const c = item as Record<string, unknown>;
      if (typeof c.name !== "string" || !c.name.trim()) continue;
      valid.push({
        id:
          typeof c.id === "string" && c.id
            ? c.id
            : `conn-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: c.name.trim().slice(0, 80),
        contact: typeof c.contact === "string" ? c.contact.trim().slice(0, 120) : "",
        whereWeMet:
          typeof c.whereWeMet === "string"
            ? c.whereWeMet.trim().slice(0, 120)
            : "School Event",
        note: typeof c.note === "string" ? c.note.trim().slice(0, 240) : "",
        edition: isValidEdition(typeof c.edition === "string" ? c.edition : null)
          ? (c.edition as EditionId)
          : "school",
        createdAt:
          typeof c.createdAt === "string"
            ? c.createdAt
            : new Date().toISOString(),
      });
    }
    return valid;
  } catch {
    return null;
  }
}

export function sanitizeFieldKeys(keys: string[]): ContactFieldKey[] {
  return keys.filter((k): k is ContactFieldKey => VALID_FIELD_KEYS.has(k));
}
