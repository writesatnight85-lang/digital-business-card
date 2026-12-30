import React, { useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  BookmarkPlus,
  Camera,
  Check,
  Clock,
  Coffee,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Hand,
  Linkedin,
  Mail,
  MessageSquare,
  Phone,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserPlus,
} from "lucide-react";
import {
  EDITIONS,
  FIELD_METADATA,
  WHERE_WE_MET_SUGGESTIONS,
  buildEditionShareUrl,
  computeCardRank,
} from "../data/sampleProfile";
import type {
  CardGameState,
  CardProfile,
  CardVisuals,
  ContactFieldKey,
  EditionId,
  SavedConnection,
} from "../types/card";
import { studioAudio } from "../utils/sound";
import {
  buildFormattedCopyText,
  buildProfileVCard,
  buildVisitorReturnVCard,
  downloadTextFile,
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
  gameState: CardGameState;
  edition: EditionId;
  visibleFields: ContactFieldKey[];
  isVisitorMode: boolean;
  isFlipped: boolean;
  onFlipToggle: () => void;
  onPreviewVisitor?: () => void;
  onOpenVisualStudio?: () => void;
  onGameAction: (kind: "highFive" | "stamp" | "copy" | "save" | "flip") => boolean;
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
      return <Coffee size={16} />;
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
  gameState,
  edition,
  visibleFields,
  isVisitorMode,
  isFlipped,
  onFlipToggle,
  onPreviewVisitor,
  onOpenVisualStudio,
  onGameAction,
  onSaveConnection,
  onToast,
}) => {
  const editionMeta = EDITIONS[edition];
  const shareUrl = useMemo(() => buildEditionShareUrl(edition), [edition]);
  const rank = useMemo(() => computeCardRank(gameState.xp), [gameState.xp]);

  // 3D pointer & touch-drag tilt state
  const tiltRef = useRef<HTMLDivElement | null>(null);
  const [tiltStyle, setTiltStyle] = useState<React.CSSProperties>({});
  const [isInteracting, setIsInteracting] = useState(false);

  // Tactile game popups & avatar bounce
  const [pops, setPops] = useState<FloatingPop[]>([]);
  const [avatarBounceKey, setAvatarBounceKey] = useState(0);
  const [highFiveStreak, setHighFiveStreak] = useState(0);
  const [levelFlashKey, setLevelFlashKey] = useState(0);

  // Copy feedback state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Back face tab state
  const [hostBackTab, setHostBackTab] = useState<"qr" | "log">("qr");
  const [visitorName, setVisitorName] = useState("");
  const [visitorContact, setVisitorContact] = useState("");
  const [whereWeMet, setWhereWeMet] = useState("");
  const [visitorNote, setVisitorNote] = useState("");
  const [showReturnQr, setShowReturnQr] = useState(false);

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

  const awardAction = (
    kind: "highFive" | "stamp" | "copy" | "save" | "flip",
    popText: string,
    tone: "gold" | "emerald",
    xPct: number,
    yPct: number
  ) => {
    const leveledUp = onGameAction(kind);
    if (leveledUp) {
      setLevelFlashKey((k) => k + 1);
      studioAudio.playLevelUp();
      spawnPop("LEVEL UP ★", "gold", 50, 14);
      onToast("Card Leveled Up! Keep exploring.");
    } else {
      spawnPop(popText, tone, xPct, yPct);
    }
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
          ? "+10 HIGH FIVE!"
          : `+10 STREAK ×${nextStreak}!`;
    awardAction("highFive", label, "gold", 24, 18);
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
      awardAction("copy", "+5 COPIED!", "emerald", 74, 52);
      onToast(toastMsg);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === keyId ? null : prev));
      }, 1800);
    } catch {
      onToast("Copy blocked by browser—select and copy manually.");
    }
  };

  const handleSaveVCard = () => {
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
      `${slug || "contact"}-${edition}.vcf`,
      vcf,
      "text/vcard;charset=utf-8"
    );
    studioAudio.playChime();
    awardAction("save", "+15 SAVED!", "emerald", 32, 78);
    onToast(`Saved ${editionMeta.shortLabel} contact card (.vcf)`);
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
    awardAction("save", "+15 CONNECTED!", "gold", 50, 26);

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
                <div className="card-top-meta">
                  <span
                    id="active-edition-badge"
                    className={`edition-chip ${edition === "personal" ? "is-personal" : ""}`}
                  >
                    <span className="edition-chip-dot" aria-hidden="true" />
                    {editionMeta.label} Edition
                  </span>

                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span
                      key={levelFlashKey}
                      id="card-rank-badge"
                      className="rank-pill"
                      title={`Card XP: ${gameState.xp} · Tap portrait, stamp, or flip to level up!`}
                    >
                      <Trophy size={11} />
                      LVL {rank.level}
                    </span>

                    {profile.isSampleData && (
                      <span
                        className="sample-tag"
                        title="Using sample school & contact details until approved"
                      >
                        Sample
                      </span>
                    )}
                  </div>
                </div>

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
                        : `${profile.schoolName} · ${profile.locationLabel}`}
                    </p>
                  </div>
                </div>

                {/* Collector Card Mini RPG Stats + Live XP Bar */}
                <div className="collector-hud" aria-label="Collector card stats">
                  <div className="collector-stats-row">
                    {profile.stats.slice(0, 3).map((stat, idx) => (
                      <div key={idx} className="stat-chip">
                        <span className="stat-chip-label">{stat.label}</span>
                        <span className="stat-chip-val">{stat.value}</span>
                      </div>
                    ))}
                  </div>
                  <div className="xp-bar-row">
                    <span className="xp-rank-title">{rank.title}</span>
                    <div
                      className="xp-track"
                      role="progressbar"
                      aria-valuenow={rank.progressPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Card interaction level progress"
                    >
                      <div
                        className="xp-fill"
                        style={{ width: `${Math.max(8, rank.progressPct)}%` }}
                      />
                    </div>
                    <span className="xp-count">{gameState.xp} XP</span>
                  </div>
                </div>

                <blockquote className="card-quote-box">
                  <p className="card-quote-text">
                    “{profile.editionNotes[edition]}”
                  </p>
                  <div className="card-tagline-micro">
                    <Sparkles size={12} color="#cfa15a" />
                    <span>{profile.campusTagline}</span>
                  </div>
                </blockquote>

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
                      const value = profile.fields[key];
                      const href = getFieldHref(key, value);
                      const isCopied = copiedKey === key;

                      return (
                        <div key={key} className="contact-row" data-field-key={key}>
                          <div className="contact-row-main">
                            <span
                              className={`contact-icon-badge ${
                                meta.isSensitive ? "is-gold" : ""
                              }`}
                              aria-hidden="true"
                            >
                              {getFieldIcon(key)}
                            </span>
                            <div className="contact-text-group">
                              <span className="contact-label">{meta.label}</span>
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

                <div className="card-primary-actions">
                  <button
                    type="button"
                    id="btn-save-contact"
                    className="btn-primary"
                    onClick={handleSaveVCard}
                  >
                    <UserPlus size={17} />
                    Save to Contacts
                  </button>

                  <button
                    type="button"
                    id="btn-flip-to-back"
                    className="btn-gold"
                    onClick={() => {
                      awardAction("flip", "+5 FLIP!", "gold", 75, 80);
                      onFlipToggle();
                    }}
                  >
                    {isVisitorMode ? (
                      <>
                        <MessageSquare size={17} />
                        Share Info Back
                      </>
                    ) : (
                      <>
                        <QrCode size={17} />
                        Show QR to Scan
                      </>
                    )}
                  </button>
                </div>

                <div className="card-stamp-footer">
                  <StampSeal
                    stampText={editionMeta.stampText}
                    onStamped={(combo) => {
                      awardAction(
                        "stamp",
                        combo >= 3 ? `COMBO ×${combo}!` : "+10 STAMPED!",
                        "emerald",
                        26,
                        88
                      );
                      if (combo === 1) {
                        onToast(`Stamped: ${editionMeta.stampText}`);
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
                        : "Let them scan this code to open their tailored version of your card."}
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
                        <QrCanvas
                          value={shareUrl}
                          monogram={profile.monogram}
                          downloadName={`principal-lee-${edition}-qr`}
                          caption={shareUrl}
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
    </div>
  );
};
