import {
  DEFAULT_VISIBILITY,
  DEFAULT_VISUALS,
  FIELD_METADATA,
  SAMPLE_PROFILE,
  isValidEdition,
} from "../src/data/sampleProfile";
import { buildProfileVCard } from "../src/utils/vcard";
import type {
  CardProfile,
  CardVisuals,
  ContactFieldKey,
  EditionId,
  FieldVisibilityMap,
} from "../src/types/card";

interface WorkerEnv {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  CARD_KV: {
    get: (key: string) => Promise<string | null>;
    put: (key: string, value: string) => Promise<void>;
  };
}

interface StoredCardBundle {
  profile: CardProfile;
  visibility: FieldVisibilityMap;
  visuals: CardVisuals;
  publishedAt: string | null;
}

interface StoredPasscodeRecord {
  saltHex: string;
  hashHex: string;
  iterations: number;
  updatedAt: string;
}

const KV_KEYS = {
  passcode: "owner_passcode_v1",
  sessionSecret: "owner_session_secret_v1",
  publishedCard: "published_card_v1",
} as const;

const SESSION_COOKIE = "ml_host_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 30; // 30 days
const MAX_PUBLISH_BYTES = 1_800_000; // ~1.8 MB max for compressed portrait + background
const ALL_FIELD_KEYS = Object.keys(FIELD_METADATA) as ContactFieldKey[];
const VALID_FIELD_SET = new Set<string>(ALL_FIELD_KEYS);

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer",
      ...extraHeaders,
    },
  });
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePasscodeHash(
  passcode: string,
  salt: Uint8Array,
  iterations = 100_000
): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(passcode),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt.buffer as ArrayBuffer,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function getOrCreateSessionSecret(env: WorkerEnv): Promise<string> {
  const existing = await env.CARD_KV.get(KV_KEYS.sessionSecret);
  if (existing && existing.length >= 64) return existing;
  const raw = new Uint8Array(32);
  crypto.getRandomValues(raw);
  const hex = bytesToHex(raw);
  await env.CARD_KV.put(KV_KEYS.sessionSecret, hex);
  return hex;
}

async function signHmacHex(secretHex: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    hexToBytes(secretHex).buffer as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(message)
  );
  return bytesToHex(new Uint8Array(sig));
}

async function createSessionCookie(
  env: WorkerEnv,
  isHttps: boolean
): Promise<string> {
  const secret = await getOrCreateSessionSecret(env);
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const nonce = bytesToHex(crypto.getRandomValues(new Uint8Array(12)));
  const payload = `${exp}.${nonce}`;
  const sig = await signHmacHex(secret, payload);
  const token = `${payload}.${sig}`;
  const parts = [
    `${SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${SESSION_TTL_SEC}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

function clearSessionCookie(isHttps: boolean): string {
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0",
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

function parseCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return part.slice(idx + 1).trim();
  }
  return null;
}

async function verifySession(request: Request, env: WorkerEnv): Promise<boolean> {
  const token = parseCookie(request.headers.get("Cookie"), SESSION_COOKIE);
  if (!token) return false;
  const segments = token.split(".");
  if (segments.length !== 3) return false;
  const [expStr, nonce, sig] = segments;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const secret = await env.CARD_KV.get(KV_KEYS.sessionSecret);
  if (!secret) return false;
  const expected = await signHmacHex(secret, `${expStr}.${nonce}`);
  return timingSafeEqualHex(sig, expected);
}

async function loadStoredBundle(env: WorkerEnv): Promise<StoredCardBundle> {
  const fallback: StoredCardBundle = {
    profile: SAMPLE_PROFILE,
    visibility: DEFAULT_VISIBILITY,
    visuals: DEFAULT_VISUALS,
    publishedAt: null,
  };
  try {
    const raw = await env.CARD_KV.get(KV_KEYS.publishedCard);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredCardBundle>;
    if (!parsed || typeof parsed !== "object") return fallback;
    return {
      profile: parsed.profile?.fullName ? parsed.profile : SAMPLE_PROFILE,
      visibility: parsed.visibility?.school ? parsed.visibility : DEFAULT_VISIBILITY,
      visuals: parsed.visuals?.bgScene ? parsed.visuals : DEFAULT_VISUALS,
      publishedAt: typeof parsed.publishedAt === "string" ? parsed.publishedAt : null,
    };
  } catch {
    return fallback;
  }
}

/**
 * Strips all non-visible contact fields and other editions' notes BEFORE sending
 * data to a visitor's browser, so private fields never cross the network.
 */
function buildFilteredVisitorPayload(
  bundle: StoredCardBundle,
  edition: EditionId
) {
  const allowedKeys = (bundle.visibility[edition] || []).filter((k) =>
    VALID_FIELD_SET.has(k)
  ) as ContactFieldKey[];
  const allowedSet = new Set<ContactFieldKey>(allowedKeys);

  const filteredFields = {} as Record<ContactFieldKey, string>;
  for (const key of ALL_FIELD_KEYS) {
    filteredFields[key] = allowedSet.has(key)
      ? String(bundle.profile.fields[key] || "")
      : "";
  }

  const filteredNotes: Record<EditionId, string> = {
    school: edition === "school" ? bundle.profile.editionNotes.school : "",
    work: edition === "work" ? bundle.profile.editionNotes.work : "",
    personal: edition === "personal" ? bundle.profile.editionNotes.personal : "",
  };

  return {
    edition,
    visibleFields: allowedKeys,
    profile: {
      ...bundle.profile,
      fields: filteredFields,
      editionNotes: filteredNotes,
    },
    visuals: bundle.visuals,
    publishedAt: bundle.publishedAt,
  };
}

function sanitizeImageDataUrl(val: unknown, maxLen: number): string | null {
  if (typeof val !== "string" || !val.trim()) return null;
  if (!val.startsWith("data:image/")) return null;
  if (val.length > maxLen) return null;
  return val;
}

function sanitizeBundleInput(raw: unknown): StoredCardBundle | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const p = obj.profile as Record<string, unknown> | undefined;
  const vis = obj.visibility as Record<string, unknown> | undefined;
  const v = obj.visuals as Record<string, unknown> | undefined;
  if (!p || !vis || !v) return null;

  const str = (val: unknown, max: number, fallback = ""): string =>
    typeof val === "string" ? val.trim().slice(0, max) : fallback;

  const rawFields = (p.fields || {}) as Record<string, unknown>;
  const cleanFields = {} as Record<ContactFieldKey, string>;
  for (const key of ALL_FIELD_KEYS) {
    cleanFields[key] = str(rawFields[key], 180, "");
  }

  const rawNotes = (p.editionNotes || {}) as Record<string, unknown>;
  const cleanNotes: Record<EditionId, string> = {
    school: str(rawNotes.school, 320, SAMPLE_PROFILE.editionNotes.school),
    work: str(rawNotes.work, 320, SAMPLE_PROFILE.editionNotes.work),
    personal: str(rawNotes.personal, 320, SAMPLE_PROFILE.editionNotes.personal),
  };

  const rawStats = Array.isArray(p.stats) ? p.stats : SAMPLE_PROFILE.stats;
  const cleanStats = rawStats.slice(0, 3).map((item, idx) => {
    const rec = (item || {}) as Record<string, unknown>;
    const fb = SAMPLE_PROFILE.stats[idx] || { label: "STAT", value: "100%" };
    return {
      label: str(rec.label, 18, fb.label) || fb.label,
      value: str(rec.value, 10, fb.value) || fb.value,
    };
  });

  const cleanVisibility: FieldVisibilityMap = {
    school: Array.isArray(vis.school)
      ? (vis.school.filter((k) => typeof k === "string" && VALID_FIELD_SET.has(k)) as ContactFieldKey[])
      : [...DEFAULT_VISIBILITY.school],
    work: Array.isArray(vis.work)
      ? (vis.work.filter((k) => typeof k === "string" && VALID_FIELD_SET.has(k)) as ContactFieldKey[])
      : [...DEFAULT_VISIBILITY.work],
    personal: Array.isArray(vis.personal)
      ? (vis.personal.filter((k) => typeof k === "string" && VALID_FIELD_SET.has(k)) as ContactFieldKey[])
      : [...DEFAULT_VISIBILITY.personal],
  };

  const frame =
    v.avatarFrame === "seal" ||
    v.avatarFrame === "shield" ||
    v.avatarFrame === "polaroid"
      ? v.avatarFrame
      : "seal";
  const bgScene =
    v.bgScene === "fireflies" ||
    v.bgScene === "leaves" ||
    v.bgScene === "constellation" ||
    v.bgScene === "calm"
      ? v.bgScene
      : "fireflies";
  const cardSurface =
    v.cardSurface === "studio" ||
    v.cardSurface === "velvet" ||
    v.cardSurface === "foil" ||
    v.cardSurface === "paper"
      ? v.cardSurface
      : "studio";
  const dim =
    typeof v.bgDimOpacity === "number" && Number.isFinite(v.bgDimOpacity)
      ? Math.min(0.85, Math.max(0.2, v.bgDimOpacity))
      : 0.52;

  return {
    profile: {
      fullName: str(p.fullName, 80, SAMPLE_PROFILE.fullName) || SAMPLE_PROFILE.fullName,
      monogram: str(p.monogram, 3, SAMPLE_PROFILE.monogram) || "ML",
      roleTitle: str(p.roleTitle, 80, SAMPLE_PROFILE.roleTitle),
      schoolName: str(p.schoolName, 100, SAMPLE_PROFILE.schoolName),
      campusTagline: str(p.campusTagline, 100, SAMPLE_PROFILE.campusTagline),
      locationLabel: str(p.locationLabel, 100, SAMPLE_PROFILE.locationLabel),
      isSampleData: Boolean(p.isSampleData),
      stats: cleanStats,
      fields: cleanFields,
      editionNotes: cleanNotes,
    },
    visibility: cleanVisibility,
    visuals: {
      avatarDataUrl: sanitizeImageDataUrl(v.avatarDataUrl, 350_000),
      avatarFrame: frame,
      bgScene,
      cardSurface,
      bgImageDataUrl: sanitizeImageDataUrl(v.bgImageDataUrl, 1_300_000),
      bgDimOpacity: dim,
    },
    publishedAt: new Date().toISOString(),
  };
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    const isHttps = url.protocol === "https:";

    if (!url.pathname.startsWith("/api/")) {
      const assetRes = await env.ASSETS.fetch(request);
      const headers = new Headers(assetRes.headers);
      headers.set("X-Content-Type-Options", "nosniff");
      headers.set("X-Frame-Options", "DENY");
      headers.set("Referrer-Policy", "no-referrer");
      const ct = headers.get("Content-Type") || "";
      if (ct.includes("text/html")) {
        headers.set("Cache-Control", "no-store");
      }
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }

    // 1. Public Visitor Card API — strictly filters out hidden fields server-side
    if (url.pathname === "/api/card" && request.method === "GET") {
      const rawEdition = url.searchParams.get("v");
      const edition: EditionId = isValidEdition(rawEdition) ? rawEdition : "school";
      const bundle = await loadStoredBundle(env);
      return jsonResponse(buildFilteredVisitorPayload(bundle, edition));
    }

    // 1b. Direct HTTPS vCard endpoint — opens native Contacts sheet on iOS and instant Open on Android
    if (url.pathname === "/api/vcard" && request.method === "GET") {
      const rawEdition = url.searchParams.get("v");
      const edition: EditionId = isValidEdition(rawEdition) ? rawEdition : "school";
      const bundle = await loadStoredBundle(env);
      const filtered = buildFilteredVisitorPayload(bundle, edition);
      const vcf = buildProfileVCard(
        filtered.profile,
        edition,
        filtered.visibleFields
      );
      const slug =
        filtered.profile.fullName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "contact";

      return new Response(vcf, {
        status: 200,
        headers: {
          "Content-Type": "text/vcard; charset=utf-8",
          "Content-Disposition": `inline; filename="${slug}-${edition}.vcf"`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
        },
      });
    }

    // 2. Owner Auth Status
    if (url.pathname === "/api/owner/status" && request.method === "GET") {
      const stored = await env.CARD_KV.get(KV_KEYS.passcode);
      const configured = Boolean(stored);
      const authenticated = configured ? await verifySession(request, env) : false;
      return jsonResponse({ configured, authenticated });
    }

    // 3. First-time Passcode Setup (one-time only; rejects once set!)
    if (url.pathname === "/api/owner/setup" && request.method === "POST") {
      const existing = await env.CARD_KV.get(KV_KEYS.passcode);
      if (existing) {
        return jsonResponse({ error: "Owner passcode is already configured." }, 409);
      }
      const body = (await request.json().catch(() => null)) as {
        passcode?: unknown;
      } | null;
      const passcode = typeof body?.passcode === "string" ? body.passcode.trim() : "";
      if (passcode.length < 6 || passcode.length > 64) {
        return jsonResponse(
          { error: "Passcode must be between 6 and 64 characters." },
          400
        );
      }

      const salt = crypto.getRandomValues(new Uint8Array(16));
      const hashHex = await derivePasscodeHash(passcode, salt);
      const record: StoredPasscodeRecord = {
        saltHex: bytesToHex(salt),
        hashHex,
        iterations: 100_000,
        updatedAt: new Date().toISOString(),
      };
      await env.CARD_KV.put(KV_KEYS.passcode, JSON.stringify(record));

      const cookie = await createSessionCookie(env, isHttps);
      return jsonResponse({ ok: true }, 200, { "Set-Cookie": cookie });
    }

    // 4. Owner Login
    if (url.pathname === "/api/owner/login" && request.method === "POST") {
      const storedRaw = await env.CARD_KV.get(KV_KEYS.passcode);
      if (!storedRaw) {
        return jsonResponse({ error: "Owner passcode has not been set yet." }, 400);
      }
      const body = (await request.json().catch(() => null)) as {
        passcode?: unknown;
      } | null;
      const passcode = typeof body?.passcode === "string" ? body.passcode.trim() : "";
      if (!passcode) {
        return jsonResponse({ error: "Please enter your passcode." }, 400);
      }

      const record = JSON.parse(storedRaw) as StoredPasscodeRecord;
      const candidateHash = await derivePasscodeHash(
        passcode,
        hexToBytes(record.saltHex),
        record.iterations || 100_000
      );

      if (!timingSafeEqualHex(candidateHash, record.hashHex)) {
        // Brief pause slows down automated guesses without logging PII
        await new Promise((r) => setTimeout(r, 350));
        return jsonResponse({ error: "Incorrect passcode." }, 401);
      }

      const cookie = await createSessionCookie(env, isHttps);
      return jsonResponse({ ok: true }, 200, { "Set-Cookie": cookie });
    }

    // 5. Owner Logout
    if (url.pathname === "/api/owner/logout" && request.method === "POST") {
      return jsonResponse({ ok: true }, 200, {
        "Set-Cookie": clearSessionCookie(isHttps),
      });
    }

    // 6. Authenticated Owner Endpoints
    const authed = await verifySession(request, env);
    if (!authed) {
      return jsonResponse({ error: "Owner authentication required." }, 401);
    }

    if (url.pathname === "/api/owner/state" && request.method === "GET") {
      const bundle = await loadStoredBundle(env);
      return jsonResponse(bundle);
    }

    if (url.pathname === "/api/owner/publish" && request.method === "PUT") {
      const rawText = await request.text();
      if (rawText.length > MAX_PUBLISH_BYTES) {
        return jsonResponse(
          { error: "Photos are slightly too large—try a smaller background image." },
          413
        );
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return jsonResponse({ error: "Invalid request format." }, 400);
      }

      const cleanBundle = sanitizeBundleInput(parsed);
      if (!cleanBundle) {
        return jsonResponse({ error: "Card data was incomplete." }, 400);
      }

      await env.CARD_KV.put(KV_KEYS.publishedCard, JSON.stringify(cleanBundle));
      return jsonResponse({ ok: true, publishedAt: cleanBundle.publishedAt });
    }

    if (url.pathname === "/api/owner/change-passcode" && request.method === "POST") {
      const body = (await request.json().catch(() => null)) as {
        currentPasscode?: unknown;
        newPasscode?: unknown;
      } | null;
      const currentPasscode =
        typeof body?.currentPasscode === "string" ? body.currentPasscode.trim() : "";
      const newPasscode =
        typeof body?.newPasscode === "string" ? body.newPasscode.trim() : "";

      if (newPasscode.length < 6 || newPasscode.length > 64) {
        return jsonResponse(
          { error: "New passcode must be between 6 and 64 characters." },
          400
        );
      }

      const storedRaw = await env.CARD_KV.get(KV_KEYS.passcode);
      if (!storedRaw) {
        return jsonResponse({ error: "No passcode set." }, 400);
      }
      const record = JSON.parse(storedRaw) as StoredPasscodeRecord;
      const checkHash = await derivePasscodeHash(
        currentPasscode,
        hexToBytes(record.saltHex),
        record.iterations || 100_000
      );
      if (!timingSafeEqualHex(checkHash, record.hashHex)) {
        await new Promise((r) => setTimeout(r, 350));
        return jsonResponse({ error: "Current passcode is incorrect." }, 401);
      }

      const salt = crypto.getRandomValues(new Uint8Array(16));
      const hashHex = await derivePasscodeHash(newPasscode, salt);
      const nextRecord: StoredPasscodeRecord = {
        saltHex: bytesToHex(salt),
        hashHex,
        iterations: 100_000,
        updatedAt: new Date().toISOString(),
      };
      await env.CARD_KV.put(KV_KEYS.passcode, JSON.stringify(nextRecord));
      const cookie = await createSessionCookie(env, isHttps);
      return jsonResponse({ ok: true }, 200, { "Set-Cookie": cookie });
    }

    return jsonResponse({ error: "Not found." }, 404);
  },
};
