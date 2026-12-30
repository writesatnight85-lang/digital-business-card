import { EDITIONS } from "../data/sampleProfile";
import type {
  CardProfile,
  ContactFieldKey,
  EditionId,
  SavedConnection,
} from "../types/card";

/** Escape special characters for RFC 6350 / vCard 3.0 values */
function escapeVCardText(raw: string): string {
  return raw
    .replace(/[\r\n]+/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .trim();
}

function cleanPhone(raw: string): string {
  return raw.replace(/[^\d+().\-\s]/g, "").trim();
}

function splitName(fullName: string): { first: string; last: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { first: "Contact", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return {
    first: parts.slice(0, -1).join(" "),
    last: parts[parts.length - 1],
  };
}

/**
 * Generates a standards-compliant vCard (.vcf) containing ONLY the fields
 * visible in the active Relationship Edition so private fields never leak.
 */
export function buildProfileVCard(
  profile: CardProfile,
  edition: EditionId,
  visibleFields: ContactFieldKey[],
  whereWeMet?: string
): string {
  const visible = new Set<ContactFieldKey>(visibleFields);
  const { first, last } = splitName(profile.fullName);
  const lines: string[] = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVCardText(last)};${escapeVCardText(first)};;;`,
    `FN:${escapeVCardText(profile.fullName)}`,
  ];

  if (edition !== "personal") {
    lines.push(`ORG:${escapeVCardText(profile.schoolName)}`);
    lines.push(`TITLE:${escapeVCardText(profile.roleTitle)}`);
  }

  if (visible.has("schoolEmail") && profile.fields.schoolEmail.trim()) {
    lines.push(
      `EMAIL;TYPE=WORK,INTERNET:${escapeVCardText(profile.fields.schoolEmail)}`
    );
  }
  if (visible.has("personalEmail") && profile.fields.personalEmail.trim()) {
    lines.push(
      `EMAIL;TYPE=HOME,INTERNET:${escapeVCardText(profile.fields.personalEmail)}`
    );
  }
  if (visible.has("officePhone") && profile.fields.officePhone.trim()) {
    lines.push(`TEL;TYPE=WORK,VOICE:${cleanPhone(profile.fields.officePhone)}`);
  }
  if (visible.has("deskPhone") && profile.fields.deskPhone.trim()) {
    lines.push(`TEL;TYPE=WORK,VOICE:${cleanPhone(profile.fields.deskPhone)}`);
  }
  if (visible.has("personalCell") && profile.fields.personalCell.trim()) {
    lines.push(`TEL;TYPE=CELL,VOICE:${cleanPhone(profile.fields.personalCell)}`);
  }
  if (visible.has("schoolWebsite") && profile.fields.schoolWebsite.trim()) {
    lines.push(`URL:${escapeVCardText(profile.fields.schoolWebsite)}`);
  }
  if (visible.has("linkedIn") && profile.fields.linkedIn.trim()) {
    lines.push(`URL;TYPE=LINKEDIN:${escapeVCardText(profile.fields.linkedIn)}`);
  }

  const noteParts: string[] = [];
  const metPlace =
    (whereWeMet && whereWeMet.trim()) ||
    (visible.has("coffeeNote") ? profile.fields.coffeeNote.trim() : "");
  if (metPlace) {
    noteParts.push(`Met at: ${metPlace}`);
  }
  if (visible.has("officeHours") && profile.fields.officeHours.trim()) {
    noteParts.push(`Open Hours: ${profile.fields.officeHours.trim()}`);
  }
  noteParts.push(`${EDITIONS[edition].label} Card`);

  lines.push(`NOTE:${escapeVCardText(noteParts.join(" · "))}`);
  lines.push("END:VCARD");

  return lines.join("\r\n");
}

/**
 * Generates a compact vCard string for the Visitor's Return QR Code
 * so the Principal can scan it straight with a phone camera.
 */
export function buildVisitorReturnVCard(input: {
  name: string;
  contact: string;
  whereWeMet: string;
  note: string;
}): string {
  const safeName = input.name.trim() || "New Connection";
  const { first, last } = splitName(safeName);
  const lines: string[] = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVCardText(last)};${escapeVCardText(first)};;;`,
    `FN:${escapeVCardText(safeName)}`,
  ];

  const contact = input.contact.trim();
  if (contact) {
    if (contact.includes("@")) {
      lines.push(`EMAIL;TYPE=INTERNET:${escapeVCardText(contact)}`);
    } else if (/\d{4,}/.test(contact)) {
      lines.push(`TEL;TYPE=CELL:${cleanPhone(contact)}`);
    }
  }

  const noteBits: string[] = [];
  if (input.whereWeMet.trim()) {
    noteBits.push(`Met: ${input.whereWeMet.trim()}`);
  }
  if (input.note.trim()) {
    noteBits.push(input.note.trim());
  }
  if (contact && !contact.includes("@") && !/\d{4,}/.test(contact)) {
    noteBits.push(`Reach via: ${contact}`);
  }

  if (noteBits.length > 0) {
    lines.push(`NOTE:${escapeVCardText(noteBits.join(" — "))}`);
  }

  lines.push("END:VCARD");
  return lines.join("\n");
}

export function buildConnectionVCard(conn: SavedConnection): string {
  return buildVisitorReturnVCard({
    name: conn.name,
    contact: conn.contact,
    whereWeMet: conn.whereWeMet,
    note: conn.note,
  });
}

/**
 * Builds an on-device Android Chrome Intent URI that launches the native
 * Google Contacts "Create contact" screen directly (zero .vcf download).
 * Only includes fields visible in the active edition.
 */
export function buildAndroidContactsIntentUrl(
  profile: CardProfile,
  edition: EditionId,
  visibleFields: ContactFieldKey[],
  fallbackUrl: string,
  whereWeMet?: string
): string {
  const visible = new Set<ContactFieldKey>(visibleFields);
  const parts: string[] = [
    "action=android.intent.action.INSERT",
    "type=vnd.android.cursor.dir/raw_contact",
  ];

  const addExtra = (key: string, value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    parts.push(`S.${key}=${encodeURIComponent(trimmed)}`);
  };

  addExtra("name", profile.fullName);

  if (edition !== "personal") {
    addExtra("company", profile.schoolName);
    addExtra("job_title", profile.roleTitle);
  }

  // Pick the primary visible phone for this edition
  const phone =
    (visible.has("personalCell") && profile.fields.personalCell.trim()) ||
    (visible.has("deskPhone") && profile.fields.deskPhone.trim()) ||
    (visible.has("officePhone") && profile.fields.officePhone.trim()) ||
    "";
  if (phone) addExtra("phone", cleanPhone(phone));

  // Pick the primary visible email for this edition
  const email =
    (visible.has("personalEmail") && profile.fields.personalEmail.trim()) ||
    (visible.has("schoolEmail") && profile.fields.schoolEmail.trim()) ||
    "";
  if (email) addExtra("email", email);

  // Build concise contact notes (including Where We Met / Website / Open Hours)
  const noteBits: string[] = [];
  const metPlace =
    (whereWeMet && whereWeMet.trim()) ||
    (visible.has("coffeeNote") ? profile.fields.coffeeNote.trim() : "");
  if (metPlace) noteBits.push(`Met at: ${metPlace}`);
  if (visible.has("officeHours") && profile.fields.officeHours.trim()) {
    noteBits.push(`Open Hours: ${profile.fields.officeHours.trim()}`);
  }
  if (visible.has("schoolWebsite") && profile.fields.schoolWebsite.trim()) {
    noteBits.push(`Website: ${profile.fields.schoolWebsite.trim()}`);
  }
  if (visible.has("linkedIn") && profile.fields.linkedIn.trim()) {
    noteBits.push(`LinkedIn: ${profile.fields.linkedIn.trim()}`);
  }
  if (noteBits.length > 0) {
    addExtra("notes", noteBits.join(" · "));
  }

  addExtra("browser_fallback_url", fallbackUrl);

  return `intent://#Intent;${parts.join(";")};end`;
}

export function isAndroidBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /android/i.test(navigator.userAgent || "");
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildFormattedCopyText(
  profile: CardProfile,
  edition: EditionId,
  visibleFields: ContactFieldKey[]
): string {
  const visible = new Set<ContactFieldKey>(visibleFields);
  const rows: string[] = [
    `${profile.fullName} — ${profile.roleTitle}`,
    edition !== "personal" ? profile.schoolName : EDITIONS.personal.label,
  ];

  const fieldOrder: Array<[ContactFieldKey, string]> = [
    ["schoolEmail", "Email"],
    ["personalEmail", "Email"],
    ["officePhone", "Office"],
    ["deskPhone", "Direct"],
    ["personalCell", "Cell"],
    ["officeHours", "Open Hours"],
    ["schoolWebsite", "Web"],
    ["linkedIn", "LinkedIn"],
    ["coffeeNote", "Where We Met"],
  ];

  for (const [key, label] of fieldOrder) {
    if (visible.has(key) && profile.fields[key].trim()) {
      rows.push(`${label}: ${profile.fields[key].trim()}`);
    }
  }

  return rows.join("\n");
}
