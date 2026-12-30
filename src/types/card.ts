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

export interface CardProfile {
  fullName: string;
  monogram: string;
  roleTitle: string;
  schoolName: string;
  campusTagline: string;
  locationLabel: string;
  isSampleData: boolean;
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
