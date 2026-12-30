import type {
  CardProfile,
  CardVisuals,
  ContactFieldKey,
  EditionId,
  FieldVisibilityMap,
} from "../types/card";

export interface VisitorCardPayload {
  edition: EditionId;
  visibleFields: ContactFieldKey[];
  profile: CardProfile;
  visuals: CardVisuals;
  publishedAt: string | null;
}

export interface OwnerStatusResponse {
  configured: boolean;
  authenticated: boolean;
}

export interface OwnerStatePayload {
  profile: CardProfile;
  visibility: FieldVisibilityMap;
  visuals: CardVisuals;
  publishedAt: string | null;
}

async function parseJsonSafe<T>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchVisitorCard(
  edition: EditionId
): Promise<VisitorCardPayload | null> {
  try {
    const res = await fetch(
      `/api/card?v=${encodeURIComponent(edition)}&_=${Date.now()}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    return await parseJsonSafe<VisitorCardPayload>(res);
  } catch {
    return null;
  }
}

export async function fetchOwnerStatus(): Promise<OwnerStatusResponse | null> {
  try {
    const res = await fetch(`/api/owner/status?_=${Date.now()}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await parseJsonSafe<OwnerStatusResponse>(res);
  } catch {
    return null;
  }
}

export async function setupOwnerPasscode(
  passcode: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/owner/setup", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || "Could not save passcode." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach server. Check your connection." };
  }
}

export async function loginOwnerPasscode(
  passcode: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/owner/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passcode }),
    });
    const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || "Incorrect passcode." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach server. Check your connection." };
  }
}

export async function logoutOwner(): Promise<void> {
  try {
    await fetch("/api/owner/logout", {
      method: "POST",
      credentials: "same-origin",
    });
  } catch {
    /* Ignore offline logout */
  }
}

export async function fetchOwnerState(): Promise<OwnerStatePayload | null> {
  try {
    const res = await fetch(`/api/owner/state?_=${Date.now()}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (!res.ok) return null;
    return await parseJsonSafe<OwnerStatePayload>(res);
  } catch {
    return null;
  }
}

export async function publishOwnerState(payload: {
  profile: CardProfile;
  visibility: FieldVisibilityMap;
  visuals: CardVisuals;
}): Promise<{ ok: true; publishedAt: string } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/owner/publish", {
      method: "PUT",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe<{
      ok?: boolean;
      publishedAt?: string;
      error?: string;
    }>(res);
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error: data?.error || "Could not publish changes right now.",
      };
    }
    return { ok: true, publishedAt: data.publishedAt || new Date().toISOString() };
  } catch {
    return { ok: false, error: "Offline — saved on this device until reconnected." };
  }
}

export async function changeOwnerPasscode(
  currentPasscode: string,
  newPasscode: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch("/api/owner/change-passcode", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPasscode, newPasscode }),
    });
    const data = await parseJsonSafe<{ ok?: boolean; error?: string }>(res);
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || "Could not update passcode." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not reach server." };
  }
}
