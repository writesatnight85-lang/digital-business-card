import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  BookmarkPlus,
  Camera,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Hand,
  Linkedin,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import {
  EDITIONS,
  FIELD_METADATA,
  WHERE_WE_MET_SUGGESTIONS,
  buildEditionShareUrl,
} from "../data/sampleProfile";
import type {
  CardProfile,
  CardVisuals,
  ContactFieldKey,
  EditionId,
  SavedConnection,
} from "../types/card";
import { studioAudio } from "../utils/sound";
import {
  buildAndroidContactsIntentUrl,
  buildFormattedCopyText,
  buildProfileVCard,
  buildVisitorReturnVCard,
  downloadTextFile,
  isAndroidBrowser,
} from "../utils/vcard";
import { PrincipalCrest } from "./PrincipalCrest";
import { QrCanvas } from "./QrCanvas";
import { StampSeal } from "./StampSeal";

interface FloatingPop {
  id: number;
  text: string;
  tone: "gold" | "emerald";
  x: number;
  y: number;
}

interface BusinessCardProps {
  profile: CardProfile;
  visuals: CardVisuals;
  edition: EditionId;
  visibleFields: ContactFieldKey[];
  isVisitorMode: boolean;
  isFlipped: boolean;
  onFlipToggle: () => void;
  onPreviewVisitor?: () => void;
  onOpenVisualStudio?: () => void;
  onSaveConnection: (conn: Omit<SavedConnection, "id" | "createdAt">) => void;
  onToast: (message: string) => void;
}

function getFieldIcon(key: ContactFieldKey) {
  switch (key) {
    case "schoolEmail":
    case "personalEmail":
      return <Mail size={16} />;
    case "officePhone":
    case "deskPhone":
    case "personalCell":
      return <Phone size={16} />;
    case "schoolWebsite":
      return <Globe size={16} />;
    case "linkedIn":
      return <Linkedin size={16} />;
    case "officeHours":
      return <Clock size={16} />;
    case "coffeeNote":
      return <MapPin size={16} />;
  }
}

function getFieldHref(key: ContactFieldKey, value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const kind = FIELD_METADATA[key].kind;
  if (kind === "email") return `mailto:${trimmed}`;
  if (kind === "phone") return `tel:${trimmed.replace(/[^\d+]/g, "")}`;
  if (kind === "url") {
    return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  }
  return null;
}

export const BusinessCard: React.FC<BusinessCardProps> = ({
  profile,
  visuals,
  edition,
  visibleFields,
  isVisitorMode,
  isFlipped,
  onFlipToggle,
  onPreviewVisitor,
  onOpenVisualStudio,
  onSaveConnection,
  onToast,
}) => {
  const editionMeta = EDITIONS[edition];
  const shareUrl = useMemo(() => buildEditionShareUrl(edition), [edition]);

  // 3D pointer & touch-drag tilt state
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});
  const [isInteracting, setIsInteracting] = useState(false);

  // Tactile game popups & avatar bounce
  const [pops, setPops] = useState<FloatingPop[]>([]);
  const [avatarBounceKey, setAvatarBounceKey] = useState(0);
  const [highFiveStreak, setHighFiveStreak] = useState(0);

  // Copy feedback state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Back face tab state
  const [hostBackTab, setHostBackTab] = useState<"qr" | "log">("qr");
  const [hostQrMode, setHostQrMode] = useState<"direct" | "web">("direct");
  const [smsSheetOpen, setSmsSheetOpen] = useState(false);
  const [smsRecipient, setSmsRecipient] = useState("");
  const [visitorName, setVisitorName] = useState("");
  const [visitorContact, setVisitorContact] = useState("");
  const [whereWeMet, setWhereWeMet] = useState("");
  const [visitorNote, setVisitorNote] = useState("");
  const [showReturnQr, setShowReturnQr] = useState(false);

  // Pre-fill visitor's "Where We Met" reply with the host's chosen Personal place
  useEffect(() => {
    if (
      isVisitorMode &&
      edition === "personal" &&
      !whereWeMet &&
      profile.fields.coffeeNote.trim()
    ) {
      setWhereWeMet(profile.fields.coffeeNote.trim());
    }
  }, [isVisitorMode, edition, profile.fields.coffeeNote, whereWeMet]);

  const visibleFieldSet = useMemo(() => new Set(visibleFields), [visibleFields]);
  const populatedVisibleFields = useMemo(
    () => visibleFields.filter((key) => Boolean(profile.fields[key]?.trim())),
    [visibleFields, profile.fields]
  );

  const allowedEmail = useMemo(() => {
    if (visibleFieldSet.has("personalEmail") && profile.fields.personalEmail.trim()) {
      return profile.fields.personalEmail.trim();
    }
    if (visibleFieldSet.has("schoolEmail") && profile.fields.schoolEmail.trim()) {
      return profile.fields.schoolEmail.trim();
    }
    return "";
  }, [visibleFieldSet, profile.fields]);

  const allowedPhone = useMemo(() => {
    if (visibleFieldSet.has("personalCell") && profile.fields.personalCell.trim()) {
      return profile.fields.personalCell.trim();
    }
    if (visibleFieldSet.has("deskPhone") && profile.fields.deskPhone.trim()) {
      return profile.fields.deskPhone.trim();
    }
    if (visibleFieldSet.has("officePhone") && profile.fields.officePhone.trim()) {
      return profile.fields.officePhone.trim();
    }
    return "";
  }, [visibleFieldSet, profile.fields]);

  const directProfileVCard = useMemo(
    () => buildProfileVCard(profile, edition, populatedVisibleFields),
    [profile, edition, populatedVisibleFields]
  );

  const returnVCardString = useMemo(
    () =>
      buildVisitorReturnVCard({
        name: visitorName,
        contact: visitorContact,
        whereWeMet,
        note: visitorNote,
      }),
    [visitorName, visitorContact, whereWeMet, visitorNote]
  );

  const spawnPop = (
    text: string,
    tone: "gold" | "emerald",
    xPct = 50,
    yPct = 24
  ) => {
    const id = Date.now() + Math.random();
    setPops((prev) => [...prev.slice(-4), { id, text, tone, x: xPct, y: yPct }]);
    window.setTimeout(() => {
      setPops((prev) => prev.filter((p) => p.id !== id));
    }, 950);
  };

  const applyTiltAt = (clientX: number, clientY: number) => {
    const el = tiltRef.current;
    if (!el || isFlipped) return;
    const rect = el.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    const rotateY = (px - 0.5) * 14;
    const rotateX = (0.5 - py) * 11;

    setIsInteracting(true);
    setTiltStyle({
      transform: `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(1.012)`,
      ["--sheen-x" as string]: `${(px * 100).toFixed(1)}%`,
      ["--sheen-y" as string]: `${(py * 100).toFixed(1)}%`,
      ["--holo-angle" as string]: `${Math.round(105 + px * 55)}deg`,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isFlipped) return;
    if (e.pointerType === "mouse" || e.buttons > 0) {
      applyTiltAt(e.clientX, e.clientY);
    }
  };

  const handlePointerLeave = () => {
    setIsInteracting(false);
    setTiltStyle({});
  };

  const handlePortraitHighFive = () => {
    const nextStreak = highFiveStreak + 1;
    setHighFiveStreak(nextStreak);
    setAvatarBounceKey((k) => k + 1);
    studioAudio.playHighFive(nextStreak);
    const label =
      nextStreak >= 5
        ? `HIGH FIVE ×${nextStreak}!`
        : nextStreak === 1
          ? "HIGH FIVE!"
          : `STREAK ×${nextStreak}!`;
    spawnPop(label, "gold", 24, 18);
  };

  const copyToClipboard = async (text: string, keyId: string, toastMsg: string) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.style.position = "fixed";
        helper.style.opacity = "0";
        document.body.appendChild(helper);
        helper.select();
        document.execCommand("copy");
        document.body.removeChild(helper);
      }
      setCopiedKey(keyId);
      studioAudio.playChime();
      spawnPop("COPIED!", "emerald", 74, 52);
      onToast(toastMsg);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === keyId ? null : prev));
      }, 1800);
    } catch {
      onToast("Copy blocked by browser—select and copy manually.");
    }
  };

  const vcardEndpointUrl = useMemo(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://card.michaellee.app";
    return `${origin}/api/vcard?v=${encodeURIComponent(edition)}`;
  }, [edition]);

  const saveContactHref = useMemo(() => {
    if (isAndroidBrowser()) {
      return buildAndroidContactsIntentUrl(
        profile,
        edition,
        populatedVisibleFields,
        vcardEndpointUrl,
        whereWeMet.trim() || undefined
      );
    }
    return vcardEndpointUrl;
  }, [profile, edition, populatedVisibleFields, vcardEndpointUrl, whereWeMet]);

  /** Pre-filled SMS body for the Host to text this exact edition's info + link */
  const hostTextShareBody = useMemo(() => {
    const contactBlock = buildFormattedCopyText(
      profile,
      edition,
      populatedVisibleFields
    );
    const intro =
      edition === "personal" && profile.fields.coffeeNote.trim()
        ? `Great meeting you at ${profile.fields.coffeeNote.trim()}! Here’s my contact info:`
        : `Great connecting with you! Here’s my contact info:`;
    return `${intro}\n\n${contactBlock}\n\nOpen card & save contact: ${shareUrl}`;
  }, [profile, edition, populatedVisibleFields, shareUrl]);

  const buildHostSmsHref = (rawPhone: string) => {
    const digits = rawPhone.replace(/[^\d+]/g, "");
    return `sms:${digits}?&body=${encodeURIComponent(hostTextShareBody)}`;
  };

  useEffect(() => {
    if (!smsSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSmsSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [smsSheetOpen]);

  const handleSaveContactClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    studioAudio.playChime();
    spawnPop("OPENING CONTACTS", "emerald", 32, 78);

    // Offline fallback when not using an Android on-device intent
    if (
      !isAndroidBrowser() &&
      typeof navigator !== "undefined" &&
      !navigator.onLine
    ) {
      e.preventDefault();
      const vcf = buildProfileVCard(
        profile,
        edition,
        populatedVisibleFields,
        whereWeMet.trim() || undefined
      );
      const slug = profile.fullName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      downloadTextFile(
        `${slug || "contact"}.vcf`,
        vcf,
        "text/vcard;charset=utf-8"
      );
      onToast("Saved contact card (.vcf)");
      return;
    }

    onToast(`Opening Contacts for ${profile.fullName}...`);
  };

  const handleSubmitExchange = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = visitorName.trim();
    if (!cleanName) {
      onToast("Add your name or nickname first.");
      return;
    }

    onSaveConnection({
      name: cleanName,
      contact: visitorContact.trim(),
      whereWeMet: whereWeMet.trim() || "In person",
      note: visitorNote.trim(),
      edition,
    });
    studioAudio.playChime();
    spawnPop("CONNECTED!", "gold", 50, 26);

    if (isVisitorMode) {
      setShowReturnQr(true);
      onToast("Return QR ready! Let Principal Lee scan your screen.");
    } else {
      setVisitorName("");
      setVisitorContact("");
      setWhereWeMet("");
      setVisitorNote("");
      onToast(`Saved ${cleanName} to your local Connections Pocket.`);
    }
  };

  const buildReplyEmailHref = () => {
    if (!allowedEmail) return "#";
    const subject = `Great meeting you${whereWeMet.trim() ? ` at ${whereWeMet.trim()}` : ""}!`;
    const bodyLines = [
      `Hi ${profile.fullName.split(" ")[0] || "there"},`,
      "",
      `Great connecting with you${whereWeMet.trim() ? ` at ${whereWeMet.trim()}` : ""}!`,
      visitorName.trim() ? `Name: ${visitorName.trim()}` : "",
      visitorContact.trim() ? `Best way to reach me: ${visitorContact.trim()}` : "",
      visitorNote.trim() ? `Note: ${visitorNote.trim()}` : "",
    ].filter(Boolean);
    return `mailto:${encodeURIComponent(allowedEmail)}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(bodyLines.join("\n"))}`;
  };

  const buildReplySmsHref = () => {
    if (!allowedPhone) return "#";
    const digits = allowedPhone.replace(/[^\d+]/g, "");
    const text = `Hi ${profile.fullName.split(" ")[0] || "Michael"}! This is ${
      visitorName.trim() || "a new connection"
    }${whereWeMet.trim() ? ` — we met at ${whereWeMet.trim()}` : ""}.${
      visitorNote.trim() ? ` ${visitorNote.trim()}` : ""
    }`;
    return `sms:${digits}?&body=${encodeURIComponent(text)}`;
  };

  const isPersonalHidden = !visibleFieldSet.has("personalCell");
  const surfaceClass = `surface-${visuals.cardSurface}`;

  return (
    <div className="card-stage">
      <div
        className={`card-float-idle ${isInteracting || isFlipped ? "is-still" : ""}`}
      >
        <div
          ref={tiltRef}
          className={`card-tilt-wrapper ${isInteracting ? "is-tilting" : ""}`}
          style={isFlipped ? undefined : tiltStyle}
          onPointerMove={handlePointerMove}
          onPointerDown={(e) => {
            if (!isFlipped && e.pointerType === "touch") {
              applyTiltAt(e.clientX, e.clientY);
            }
          }}
          onPointerUp={handlePointerLeave}
          onPointerLeave={handlePointerLeave}
        >
          {/* Floating game score / streak popups */}
          <div className="floating-pop-layer" aria-hidden="true">
            {pops.map((pop) => (
              <span
                key={pop.id}
                className={`floating-pop-chip is-${pop.tone}`}
                style={{ left: `${pop.x}%`, top: `${pop.y}%` }}
              >
                {pop.text}
              </span>
            ))}
          </div>

          <div
            id="digital-business-card"
            className={`card-flip-scene ${isFlipped ? "is-flipped" : ""}`}
          >
            {/* ======================== FRONT FACE ======================== */}
            <section
              className={`card-face card-face-front ${surfaceClass}`}
              aria-label="Business card front"
              aria-hidden={isFlipped}
            >
              <div className="card-foil-sheen" aria-hidden="true" />
              <div className="card-holo-sweep" aria-hidden="true" />

              <div className="card-inner">
                {(!isVisitorMode || profile.isSampleData) && (
                  <div className="card-top-meta">
                    {!isVisitorMode && (
                      <span
                        id="active-edition-badge"
                        className={`edition-chip ${edition === "personal" ? "is-personal" : ""}`}
                      >
                        <span className="edition-chip-dot" aria-hidden="true" />
                        {editionMeta.label} Edition
                      </span>
                    )}

                    {profile.isSampleData && (
                      <span
                        className="sample-tag"
                        title="Using sample school & contact details until approved"
                      >
                        Sample
                      </span>
                    )}
                  </div>
                )}

                {/* Living Hero with Interactive High-Five Portrait / Crest */}
                <div className="card-hero">
                  <div className="avatar-stage">
                    <button
                      type="button"
                      id="btn-portrait-highfive"
                      key={avatarBounceKey}
                      className={`avatar-interactive-btn frame-${visuals.avatarFrame} ${
                        avatarBounceKey > 0 ? "is-bouncing" : ""
                      }`}
                      onClick={handlePortraitHighFive}
                      aria-label="Tap portrait for a Hallway High-Five"
                      title="Tap for a Hallway High-Five!"
                    >
                      {visuals.avatarDataUrl ? (
                        <img
                          src={visuals.avatarDataUrl}
                          alt={`${profile.fullName} portrait`}
                          className="avatar-photo-img"
                        />
                      ) : (
                        <PrincipalCrest
                          monogram={profile.monogram}
                          edition={edition}
                        />
                      )}
                      <span className="avatar-tap-hint" aria-hidden="true">
                        <Hand size={11} />
                      </span>
                    </button>

                    {!isVisitorMode && onOpenVisualStudio && (
                      <button
                        type="button"
                        id="btn-quick-edit-photo"
                        className="avatar-edit-shortcut"
                        onClick={onOpenVisualStudio}
                        aria-label="Change picture or background"
                        title="Edit Picture & Background"
                      >
                        <Camera size={12} />
                      </button>
                    )}
                  </div>

                  <div className="hero-text">
                    <h1 id="card-owner-name" className="hero-name">
                      {profile.fullName}
                    </h1>
                    <p className="hero-role">{profile.roleTitle}</p>
                    <p className="hero-school">
                      {edition === "personal"
                        ? profile.campusTagline
                        : profile.locationLabel.trim()
                          ? `${profile.schoolName} · ${profile.locationLabel.trim()}`
                          : profile.schoolName}
                    </p>
                  </div>
                </div>

                {profile.editionNotes[edition]?.trim() && (
                  <blockquote className="card-quote-box">
                    <p className="card-quote-text">
                      “{profile.editionNotes[edition]}”
                    </p>
                    {profile.campusTagline.trim() && (
                      <div className="card-tagline-micro">
                        <Sparkles size={12} color="#cfa15a" />
                        <span>{profile.campusTagline}</span>
                      </div>
                    )}
                  </blockquote>
                )}

                <div
                  id="card-contact-fields"
                  className="contact-list"
                  aria-label="Shared contact details"
                >
                  {populatedVisibleFields.length === 0 ? (
                    <div
                      className="empty-pocket-state"
                      style={{ padding: "18px 14px" }}
                    >
                      <p>
                        All fields are currently hidden for this edition. Turn at
                        least one field on in your Privacy Toggles below.
                      </p>
                    </div>
                  ) : (
                    populatedVisibleFields.map((key) => {
                      const meta = FIELD_METADATA[key];
                      const displayLabel = isVisitorMode
                        ? key === "personalCell"
                          ? "Mobile"
                          : key === "personalEmail"
                            ? "Email"
                            : key === "schoolEmail"
                              ? "Email"
                              : meta.label
                        : meta.label;
                      const value = profile.fields[key];
                      const href = getFieldHref(key, value);
                      const isCopied = copiedKey === key;

                      return (
                        <div key={key} className="contact-row" data-field-key={key}>
                          <div className="contact-row-main">
                            <span
                              className={`contact-icon-badge ${
                                !isVisitorMode && meta.isSensitive ? "is-gold" : ""
                              }`}
                              aria-hidden="true"
                            >
                              {getFieldIcon(key)}
                            </span>
                            <div className="contact-text-group">
                              <span className="contact-label">{displayLabel}</span>
                              {href ? (
                                <a
                                  href={href}
                                  target={meta.kind === "url" ? "_blank" : undefined}
                                  rel={
                                    meta.kind === "url"
                                      ? "noopener noreferrer"
                                      : undefined
                                  }
                                  className="contact-value"
                                >
                                  {meta.kind === "url"
                                    ? value.replace(/^https?:\/\/(www\.)?/i, "")
                                    : value}
                                  {meta.kind === "url" && (
                                    <ExternalLink
                                      size={12}
                                      style={{
                                        marginLeft: 5,
                                        verticalAlign: "-1px",
                                        opacity: 0.7,
                                      }}
                                    />
                                  )}
                                </a>
                              ) : (
                                <span className="contact-value">{value}</span>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            className={`row-copy-btn ${isCopied ? "is-copied" : ""}`}
                            onClick={() =>
                              void copyToClipboard(
                                value,
                                key,
                                `Copied ${meta.shortLabel}`
                              )
                            }
                            aria-label={`Copy ${meta.label}`}
                          >
                            {isCopied ? <Check size={14} /> : <Copy size={14} />}
                            <span>{isCopied ? "Copied" : "Copy"}</span>
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {!isVisitorMode && (
                  <div className="privacy-reassurance-line">
                    <ShieldCheck
                      size={15}
                      color={isPersonalHidden ? "#00962b" : "#cfa15a"}
                    />
                    <span>
                      {isPersonalHidden
                        ? "Personal cell stays private in this edition."
                        : "Personal Circle edition — includes personal cell."}
                    </span>
                  </div>
                )}

                <div className="card-primary-actions">
                  {isVisitorMode ? (
                    <>
                      <a
                        id="btn-save-contact"
                        href={saveContactHref}
                        className="btn-primary"
                        style={{ textDecoration: "none" }}
                        onClick={handleSaveContactClick}
                      >
                        <UserPlus size={17} />
                        Save to Contacts
                      </a>

                      <button
                        type="button"
                        id="btn-flip-to-back"
                        className="btn-gold"
                        onClick={onFlipToggle}
                      >
                        <MessageSquare size={17} />
                        Share Info Back
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        id="btn-flip-to-back"
                        className="btn-primary"
                        onClick={onFlipToggle}
                      >
                        <QrCode size={17} />
                        Scan QR to Add
                      </button>

                      <button
                        type="button"
                        id="btn-host-text-card"
                        className="btn-gold"
                        onClick={() => {
                          studioAudio.playClick();
                          setSmsSheetOpen(true);
                        }}
                      >
                        <MessageSquare size={17} />
                        Text Contact Info
                      </button>
                    </>
                  )}
                </div>

                <div className="card-stamp-footer">
                  <StampSeal
                    stampText={
                      isVisitorMode
                        ? "NICE TO MEET YOU"
                        : editionMeta.stampText
                    }
                    onStamped={(combo) => {
                      spawnPop(
                        combo >= 3 ? `COMBO ×${combo}!` : "STAMPED!",
                        "emerald",
                        26,
                        88
                      );
                      if (combo === 1) {
                        onToast(
                          isVisitorMode
                            ? "Stamped: NICE TO MEET YOU"
                            : `Stamped: ${editionMeta.stampText}`
                        );
                      }
                    }}
                  />

                  <button
                    type="button"
                    id="btn-copy-all-info"
                    className="copy-all-link"
                    onClick={() =>
                      void copyToClipboard(
                        buildFormattedCopyText(
                          profile,
                          edition,
                          populatedVisibleFields
                        ),
                        "all-card",
                        "Copied full contact card text"
                      )
                    }
                  >
                    {copiedKey === "all-card" ? (
                      <Check size={14} />
                    ) : (
                      <Copy size={14} />
                    )}
                    Copy All
                  </button>
                </div>
              </div>
            </section>

            {/* ======================== BACK FACE ======================== */}
            <section
              className={`card-face card-face-back ${surfaceClass}`}
              aria-label="Business card back"
              aria-hidden={!isFlipped}
            >
              <div className="card-inner">
                <div className="back-header">
                  <div>
                    <h2 className="back-title">
                      {isVisitorMode
                        ? "Nice to Meet You!"
                        : `${editionMeta.label} QR`}
                    </h2>
                    <p className="back-subtitle">
                      {isVisitorMode
                        ? "Share a quick note & where we met—no account or server needed."
                        : hostQrMode === "direct"
                          ? "Any iPhone or Android camera can scan this to add you straight to contacts."
                          : "Backup QR: opens your interactive web card so they can view & share back."}
                    </p>
                  </div>

                  <button
                    type="button"
                    id="btn-flip-to-front"
                    className="icon-pill-btn"
                    onClick={onFlipToggle}
                    aria-label="Flip back to card front"
                  >
                    <ArrowLeftRight size={15} />
                    <span>Front</span>
                  </button>
                </div>

                {!isVisitorMode && (
                  <>
                    <div className="handoff-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={hostBackTab === "qr"}
                        className={`handoff-tab-btn ${
                          hostBackTab === "qr" ? "is-active" : ""
                        }`}
                        onClick={() => {
                          studioAudio.playClick();
                          setHostBackTab("qr");
                        }}
                      >
                        <QrCode size={15} />
                        Scannable QR
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={hostBackTab === "log"}
                        className={`handoff-tab-btn ${
                          hostBackTab === "log" ? "is-active" : ""
                        }`}
                        onClick={() => {
                          studioAudio.playClick();
                          setHostBackTab("log");
                        }}
                      >
                        <BookmarkPlus size={15} />
                        Remember Who I Met
                      </button>
                    </div>

                    {hostBackTab === "qr" ? (
                      <>
                        <div className="met-chips-row" style={{ justifyContent: "center" }}>
                          <button
                            type="button"
                            id="btn-qr-mode-direct"
                            className={`met-chip ${hostQrMode === "direct" ? "is-selected" : ""}`}
                            onClick={() => {
                              studioAudio.playClick();
                              setHostQrMode("direct");
                            }}
                          >
                            Instant Camera Contact QR
                          </button>
                          <button
                            type="button"
                            id="btn-qr-mode-web"
                            className={`met-chip ${hostQrMode === "web" ? "is-selected" : ""}`}
                            onClick={() => {
                              studioAudio.playClick();
                              setHostQrMode("web");
                            }}
                          >
                            Web Card QR (Backup)
                          </button>
                        </div>

                        <QrCanvas
                          value={hostQrMode === "web" ? shareUrl : directProfileVCard}
                          monogram={profile.monogram}
                          downloadName={`principal-lee-${edition}-${hostQrMode}-qr`}
                          caption={
                            hostQrMode === "web"
                              ? shareUrl
                              : `Direct Add-to-Contacts QR (${editionMeta.shortLabel})`
                          }
                          onDownloaded={() =>
                            onToast("Downloaded scannable QR image (.png)")
                          }
                        />

                        <div className="privacy-reassurance-line">
                          <ShieldCheck size={15} color="#00962b" />
                          <span>
                            <strong>{populatedVisibleFields.length} fields shared</strong>{" "}
                            · {editionMeta.privacySummary}
                          </span>
                        </div>

                        <div className="qr-actions-row">
                          <button
                            type="button"
                            id="btn-copy-edition-link"
                            className="btn-secondary"
                            onClick={() =>
                              void copyToClipboard(
                                shareUrl,
                                "share-url",
                                `Copied ${editionMeta.shortLabel} card link`
                              )
                            }
                          >
                            {copiedKey === "share-url" ? (
                              <Check size={15} />
                            ) : (
                              <Copy size={15} />
                            )}
                            Copy Card Link
                          </button>

                          {onPreviewVisitor && (
                            <button
                              type="button"
                              id="btn-preview-visitor-from-qr"
                              className="btn-primary"
                              onClick={onPreviewVisitor}
                            >
                              <Eye size={15} />
                              Preview Their View
                            </button>
                          )}
                        </div>
                      </>
                    ) : (
                      <form className="handoff-form" onSubmit={handleSubmitExchange}>
                        <div className="field-group">
                          <label htmlFor="host-met-name" className="field-label">
                            Name or Nickname *
                          </label>
                          <input
                            id="host-met-name"
                            type="text"
                            className="studio-input"
                            placeholder="e.g. Jordan Rivera (Sample)"
                            value={visitorName}
                            onChange={(e) => setVisitorName(e.target.value)}
                            maxLength={80}
                            required
                          />
                        </div>

                        <div className="field-group">
                          <label htmlFor="host-met-contact" className="field-label">
                            Email or Phone (Optional)
                          </label>
                          <input
                            id="host-met-contact"
                            type="text"
                            className="studio-input"
                            placeholder="email@example.com or (555) 012-3456"
                            value={visitorContact}
                            onChange={(e) => setVisitorContact(e.target.value)}
                            maxLength={120}
                          />
                        </div>

                        <div className="field-group">
                          <label htmlFor="host-met-where" className="field-label">
                            Where We Met
                          </label>
                          <input
                            id="host-met-where"
                            type="text"
                            className="studio-input"
                            placeholder="e.g. Back-to-School Night"
                            value={whereWeMet}
                            onChange={(e) => setWhereWeMet(e.target.value)}
                            maxLength={120}
                          />
                          <div className="met-chips-row">
                            {WHERE_WE_MET_SUGGESTIONS[edition].map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                className={`met-chip ${
                                  whereWeMet === chip ? "is-selected" : ""
                                }`}
                                onClick={() => {
                                  studioAudio.playClick();
                                  setWhereWeMet(chip);
                                }}
                              >
                                {chip}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="field-group">
                          <label htmlFor="host-met-note" className="field-label">
                            Quick Memory Note
                          </label>
                          <textarea
                            id="host-met-note"
                            className="studio-textarea"
                            placeholder="Something to remember next time we chat..."
                            value={visitorNote}
                            onChange={(e) => setVisitorNote(e.target.value)}
                            maxLength={240}
                          />
                        </div>

                        <button type="submit" className="btn-primary">
                          <BookmarkPlus size={16} />
                          Save to Local Pocket
                        </button>
                      </form>
                    )}
                  </>
                )}

                {isVisitorMode && (
                  <>
                    {!showReturnQr ? (
                      <form
                        id="visitor-handoff-form"
                        className="handoff-form"
                        onSubmit={handleSubmitExchange}
                      >
                        <div className="field-group">
                          <label htmlFor="visitor-name-input" className="field-label">
                            Your Name or Nickname *
                          </label>
                          <input
                            id="visitor-name-input"
                            type="text"
                            className="studio-input"
                            placeholder="How should Principal Lee remember you?"
                            value={visitorName}
                            onChange={(e) => setVisitorName(e.target.value)}
                            maxLength={80}
                            required
                          />
                        </div>

                        <div className="field-group">
                          <label
                            htmlFor="visitor-contact-input"
                            className="field-label"
                          >
                            Your Email or Phone (Optional)
                          </label>
                          <input
                            id="visitor-contact-input"
                            type="text"
                            className="studio-input"
                            placeholder="Only share what you're comfortable sharing"
                            value={visitorContact}
                            onChange={(e) => setVisitorContact(e.target.value)}
                            maxLength={120}
                          />
                        </div>

                        <div className="field-group">
                          <label htmlFor="visitor-where-input" className="field-label">
                            Where We Met
                          </label>
                          <input
                            id="visitor-where-input"
                            type="text"
                            className="studio-input"
                            placeholder="e.g. Science Showcase, Coffee Shop..."
                            value={whereWeMet}
                            onChange={(e) => setWhereWeMet(e.target.value)}
                            maxLength={120}
                          />
                          <div className="met-chips-row">
                            {WHERE_WE_MET_SUGGESTIONS[edition].map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                className={`met-chip ${
                                  whereWeMet === chip ? "is-selected" : ""
                                }`}
                                onClick={() => {
                                  studioAudio.playClick();
                                  setWhereWeMet(chip);
                                }}
                              >
                                {chip}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="field-group">
                          <label htmlFor="visitor-note-input" className="field-label">
                            Quick Note (Optional)
                          </label>
                          <textarea
                            id="visitor-note-input"
                            className="studio-textarea"
                            placeholder="Great chatting about robotics club!"
                            value={visitorNote}
                            onChange={(e) => setVisitorNote(e.target.value)}
                            maxLength={240}
                          />
                        </div>

                        <button
                          type="submit"
                          id="btn-generate-return-qr"
                          className="btn-primary"
                        >
                          <QrCode size={17} />
                          Create Return QR & Save Memory
                        </button>
                      </form>
                    ) : (
                      <div className="handoff-form">
                        <QrCanvas
                          value={returnVCardString}
                          monogram={visitorName.slice(0, 2) || "HI"}
                          downloadName="my-return-contact-qr"
                          caption={`Return card for ${visitorName} · ${
                            whereWeMet.trim() || "Met today"
                          }`}
                          onDownloaded={() => onToast("Saved your return QR image")}
                        />

                        <p className="back-subtitle" style={{ textAlign: "center" }}>
                          Hold this up so Principal Lee can scan you straight into
                          contacts—or send a quick pre-filled hello below:
                        </p>

                        <div className="return-qr-actions">
                          {allowedEmail && (
                            <a
                              id="btn-send-reply-email"
                              href={buildReplyEmailHref()}
                              className="btn-primary"
                              style={{ textDecoration: "none" }}
                              onClick={() => studioAudio.playChime()}
                            >
                              <Send size={15} />
                              Send Email
                            </a>
                          )}

                          {allowedPhone && edition === "personal" && (
                            <a
                              id="btn-send-reply-sms"
                              href={buildReplySmsHref()}
                              className="btn-gold"
                              style={{ textDecoration: "none" }}
                              onClick={() => studioAudio.playChime()}
                            >
                              <MessageSquare size={15} />
                              Send Text
                            </a>
                          )}

                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => {
                              studioAudio.playClick();
                              setShowReturnQr(false);
                            }}
                          >
                            Edit My Note
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Quick Host SMS Recipient Sheet */}
      {!isVisitorMode && smsSheetOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sms-sheet-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSmsSheetOpen(false);
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: 420 }}>
            <div className="modal-header">
              <div>
                <h2 id="sms-sheet-title" className="modal-title">
                  Text My Card
                </h2>
                <p className="modal-sub">
                  Enter their phone number to jump straight into a ready-to-send
                  text message with your {editionMeta.label} details.
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSmsSheetOpen(false)}
                aria-label="Close text prompt"
              >
                <X size={18} />
              </button>
            </div>

            <form
              className="handoff-form"
              onSubmit={(e) => {
                e.preventDefault();
                const digits = smsRecipient.replace(/[^\d+]/g, "");
                if (digits.length < 7) {
                  onToast("Enter a phone number first (at least 7 digits).");
                  return;
                }
                studioAudio.playChime();
                setSmsSheetOpen(false);
                window.location.href = buildHostSmsHref(digits);
              }}
            >
              <div className="field-group">
                <label htmlFor="host-sms-phone-input" className="field-label">
                  Their Phone Number
                </label>
                <input
                  id="host-sms-phone-input"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  autoFocus
                  className="studio-input"
                  placeholder="(704) 555-1234"
                  value={smsRecipient}
                  onChange={(e) => setSmsRecipient(e.target.value)}
                />
              </div>

              <button
                type="submit"
                id="btn-launch-host-sms"
                className="btn-primary"
              >
                <Send size={16} />
                Open Text Message
              </button>

              <a
                href={buildHostSmsHref("")}
                className="btn-secondary"
                style={{ textDecoration: "none" }}
                onClick={() => {
                  studioAudio.playClick();
                  setSmsSheetOpen(false);
                }}
              >
                Pick from Recent Conversations Instead
              </a>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
