import type {
  CardProfile,
  ContactFieldKey,
  EditionDefinition,
  EditionId,
  FieldVisibilityMap,
} from "../types/card";

export const PUBLIC_CARD_ORIGIN = "https://cardmichaelleeapp.michaellee.app";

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
    label: "Favorite Local Spot",
    shortLabel: "Coffee Spot",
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
  fields: {
    schoolEmail: "principal.lee@oakridge-sample.edu",
    officePhone: "(555) 014-2890",
    deskPhone: "(555) 014-2894",
    schoolWebsite: "https://oakridge-sample.edu",
    officeHours: "Tue & Thu · 8:15–9:30 AM",
    linkedIn: "https://linkedin.com/in/michael-lee-sample",
    personalCell: "(555) 019-4412",
    personalEmail: "michael.sample@studio-mail.example",
    coffeeNote: "Cedar & Ink Coffee Roasters (corner booth)",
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

export const WHERE_WE_MET_SUGGESTIONS: Record<EditionId, string[]> = {
  school: [
    "Back-to-School Night",
    "Morning Drop-Off",
    "PTA / Family Coffee",
    "Student Showcase",
  ],
  work: [
    "Principals Summit",
    "District Workshop",
    "Campus Visit",
    "EdTech Panel",
  ],
  personal: [
    "Local Coffee Shop",
    "Community Event",
    "Neighborhood Walk",
    "Mutual Friends",
  ],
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
