import type {
  AvatarFrameId,
  BackgroundSceneId,
  CardGameState,
  CardProfile,
  CardSurfaceId,
  CardVisuals,
  ContactFieldKey,
  EditionDefinition,
  EditionId,
  FieldVisibilityMap,
} from "../types/card";

export const PUBLIC_CARD_ORIGIN = "https://card.michaellee.app";

export const DEFAULT_VISUALS: CardVisuals = {
  avatarDataUrl: null,
  avatarFrame: "seal",
  bgScene: "fireflies",
  cardSurface: "studio",
  bgImageDataUrl: null,
  bgDimOpacity: 0.52,
};

export const DEFAULT_GAME_STATE: CardGameState = {
  xp: 0,
  highFives: 0,
  stamps: 0,
  flips: 0,
};

export const BACKGROUND_SCENES: Array<{
  id: BackgroundSceneId;
  label: string;
  desc: string;
}> = [
  { id: "fireflies", label: "Chalk & Gold Dust", desc: "Warm glowing motes drifting around your card" },
  { id: "leaves", label: "Drifting Oak Leaves", desc: "Animated autumn-gold & emerald leaves" },
  { id: "constellation", label: "Starlight Compass", desc: "Gentle twinkling brass constellations" },
  { id: "calm", label: "Calm Paper", desc: "Classic warm studio grain with minimal motion" },
];

export const CARD_SURFACES: Array<{
  id: CardSurfaceId;
  label: string;
  desc: string;
}> = [
  { id: "studio", label: "Chalkboard Studio", desc: "Signature warm dark/alabaster card" },
  { id: "velvet", label: "Emerald Velvet", desc: "Deep botanical forest-emerald tint" },
  { id: "foil", label: "Sand-Gold Collector", desc: "Gilded brass foil border & shimmer" },
  { id: "paper", label: "Cotton Letterpress", desc: "Crisp double-ruled stationery frame" },
];

export const AVATAR_FRAMES: Array<{
  id: AvatarFrameId;
  label: string;
}> = [
  { id: "seal", label: "Gold Seal" },
  { id: "shield", label: "Collector Shield" },
  { id: "polaroid", label: "Polaroid Pin" },
];

export interface CardRankInfo {
  level: number;
  title: string;
  currentIntoLevel: number;
  neededForNext: number;
  progressPct: number;
}

const RANK_TITLES = [
  "Hallway Hello",
  "Campus Neighbor",
  "Honor Roll Pal",
  "Studio Collaborator",
  "Golden Bell Legend",
];

export function computeCardRank(xp: number): CardRankInfo {
  const step = 40;
  const level = Math.min(RANK_TITLES.length, Math.floor(xp / step) + 1);
  const title = RANK_TITLES[level - 1];
  const isMax = level >= RANK_TITLES.length;
  const currentIntoLevel = isMax ? step : xp % step;
  return {
    level,
    title,
    currentIntoLevel,
    neededForNext: step,
    progressPct: isMax ? 100 : Math.min(100, Math.round((currentIntoLevel / step) * 100)),
  };
}

export const FIELD_METADATA: Record<
  ContactFieldKey,
  {
    label: string;
    shortLabel: string;
    kind: "email" | "phone" | "url" | "text";
    isSensitive?: boolean;
  }
> = {
  schoolEmail: {
    label: "School Email",
    shortLabel: "School Email",
    kind: "email",
  },
  officePhone: {
    label: "Main Office",
    shortLabel: "Main Office",
    kind: "phone",
  },
  deskPhone: {
    label: "Direct Office Line",
    shortLabel: "Office Line",
    kind: "phone",
  },
  schoolWebsite: {
    label: "School Website",
    shortLabel: "Website",
    kind: "url",
  },
  officeHours: {
    label: "Principal Open Hours",
    shortLabel: "Open Hours",
    kind: "text",
  },
  linkedIn: {
    label: "Educator Profile",
    shortLabel: "LinkedIn",
    kind: "url",
  },
  personalCell: {
    label: "Personal Cell",
    shortLabel: "Personal Cell",
    kind: "phone",
    isSensitive: true,
  },
  personalEmail: {
    label: "Personal Email",
    shortLabel: "Personal Email",
    kind: "email",
    isSensitive: true,
  },
  coffeeNote: {
    label: "Where We Met",
    shortLabel: "Where We Met",
    kind: "text",
  },
};

export const EDITIONS: Record<EditionId, EditionDefinition> = {
  school: {
    id: "school",
    label: "School & Families",
    shortLabel: "Families",
    audienceLabel: "Families & Campus Community",
    stampText: "OAKRIDGE · CAMPUS PASS",
    privacySummary: "Personal cell & personal email stay hidden",
    defaultVisibleFields: [
      "schoolEmail",
      "officePhone",
      "schoolWebsite",
      "officeHours",
    ],
    primaryReplyChannel: "email",
  },
  work: {
    id: "work",
    label: "Work & Educators",
    shortLabel: "Work",
    audienceLabel: "Colleagues & District Partners",
    stampText: "EDUCATOR · STUDIO EXCHANGE",
    privacySummary: "Personal cell stays private · work channels only",
    defaultVisibleFields: [
      "schoolEmail",
      "deskPhone",
      "linkedIn",
      "schoolWebsite",
    ],
    primaryReplyChannel: "email",
  },
  personal: {
    id: "personal",
    label: "Personal & Friends",
    shortLabel: "Personal",
    audienceLabel: "Friends & Personal Circle",
    stampText: "FRIEND · COFFEE INVITE",
    privacySummary: "Shares personal cell & personal email",
    defaultVisibleFields: ["personalCell", "personalEmail", "coffeeNote"],
    primaryReplyChannel: "sms",
  },
};

export const EDITION_ORDER: EditionId[] = ["school", "work", "personal"];

export const DEFAULT_VISIBILITY: FieldVisibilityMap = {
  school: [...EDITIONS.school.defaultVisibleFields],
  work: [...EDITIONS.work.defaultVisibleFields],
  personal: [...EDITIONS.personal.defaultVisibleFields],
};

/**
 * SAMPLE DATA ONLY — Replace with your real public details once ready.
 * Never store real student or private staff records in client-side code.
 */
export const SAMPLE_PROFILE: CardProfile = {
  fullName: "Michael Lee",
  monogram: "ML",
  roleTitle: "School Principal",
  schoolName: "Oakridge Studio School",
  campusTagline: "Curiosity, Kindness & Craft",
  locationLabel: "Maple Grove Campus · Room 101",
  isSampleData: true,
  stats: [
    { label: "OPEN DOOR", value: "100%" },
    { label: "HIGH-FIVES", value: "∞" },
    { label: "COFFEE LVL", value: "MAX" },
  ],
  fields: {
    schoolEmail: "principal.lee@oakridge-sample.edu",
    officePhone: "(555) 014-2890",
    deskPhone: "(555) 014-2894",
    schoolWebsite: "https://oakridge-sample.edu",
    officeHours: "Tue & Thu · 8:15–9:30 AM",
    linkedIn: "https://linkedin.com/in/michael-lee-sample",
    personalCell: "(555) 019-4412",
    personalEmail: "michael.sample@studio-mail.example",
    coffeeNote: "Coffee Shop",
  },
  editionNotes: {
    school:
      "Every student's story matters here. My office door is always open—feel free to reach out anytime.",
    work:
      "Building joyful, student-centered learning communities. Always glad to trade leadership notes and ideas.",
    personal:
      "So glad we crossed paths today! Shoot me a text anytime—the next cup of coffee is on me.",
  },
};

export const PERSONAL_MET_PRESETS: string[] = [
  "Coffee Shop",
  "Family Event",
  "Community Event",
  "Restaurant / Dinner",
  "Through Mutual Friends",
  "Local Park / Trail",
  "School / Kids’ Activity",
];

export const WHERE_WE_MET_SUGGESTIONS: Record<EditionId, string[]> = {
  school: [
    "Open House",
    "Campus Tour / Visit",
    "Orientation / Info Night",
    "Parent-Teacher Conference",
    "Student Showcase / Awards",
    "Graduation / Ceremony",
  ],
  work: [
    "District Meeting",
    "Principals Summit",
    "Conference / Workshop",
    "Campus Visit",
    "Panel / Presentation",
    "Community Partnership",
  ],
  personal: [...PERSONAL_MET_PRESETS],
};

export function isValidEdition(value: string | null | undefined): value is EditionId {
  return value === "school" || value === "work" || value === "personal";
}

export function buildEditionShareUrl(edition: EditionId): string {
  // Privacy rule: only a non-identifying edition key goes in the URL—never personal info.
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") {
      return `${window.location.origin}/?v=${edition}`;
    }
  }
  return `${PUBLIC_CARD_ORIGIN}/?v=${edition}`;
}
