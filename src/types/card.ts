export type EditionId = "school" | "work" | "personal";

export type ContactFieldKey =
  | "schoolEmail"
  | "officePhone"
  | "deskPhone"
  | "schoolWebsite"
  | "officeHours"
  | "linkedIn"
  | "personalCell"
  | "personalEmail"
  | "coffeeNote";

export type BackgroundSceneId = "fireflies" | "leaves" | "constellation" | "calm";
export type CardSurfaceId = "studio" | "velvet" | "foil" | "paper";
export type AvatarFrameId = "seal" | "shield" | "polaroid";

export interface CardVisuals {
  avatarDataUrl: string | null;
  avatarFrame: AvatarFrameId;
  bgScene: BackgroundSceneId;
  cardSurface: CardSurfaceId;
  bgImageDataUrl: string | null;
  bgDimOpacity: number; // 0.2 to 0.85
}

export interface CardGameState {
  xp: number;
  highFives: number;
  stamps: number;
  flips: number;
}

export interface CardStatBadge {
  label: string;
  value: string;
}

export interface CardProfile {
  fullName: string;
  monogram: string;
  roleTitle: string;
  schoolName: string;
  campusTagline: string;
  locationLabel: string;
  isSampleData: boolean;
  stats: CardStatBadge[];
  fields: Record<ContactFieldKey, string>;
  editionNotes: Record<EditionId, string>;
}

export interface EditionDefinition {
  id: EditionId;
  label: string;
  shortLabel: string;
  audienceLabel: string;
  stampText: string;
  privacySummary: string;
  defaultVisibleFields: ContactFieldKey[];
  primaryReplyChannel: "email" | "sms";
}

export type FieldVisibilityMap = Record<EditionId, ContactFieldKey[]>;

export interface SavedConnection {
  id: string;
  name: string;
  contact: string;
  whereWeMet: string;
  note: string;
  edition: EditionId;
  createdAt: string;
}

export type ThemeMode = "dark" | "light";

export interface AppPreferences {
  theme: ThemeMode;
  soundEnabled: boolean;
  lastEdition: EditionId;
}
