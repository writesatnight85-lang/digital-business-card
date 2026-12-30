import React from "react";
import type { EditionId } from "../types/card";

interface PrincipalCrestProps {
  monogram: string;
  edition: EditionId;
}

/**
 * Hand-crafted Warm Editorial Studio crest blending a school open book,
 * botanical oak leaves, and a brass compass star around the Principal's monogram.
 */
export const PrincipalCrest: React.FC<PrincipalCrestProps> = ({
  monogram,
  edition,
}) => {
  const accentColor = edition === "personal" ? "#cfa15a" : "#00962b";
  const safeMonogram = (monogram.trim().slice(0, 3) || "ML").toUpperCase();

  return (
    <div className="crest-wrap" aria-hidden="true">
      <svg
        className="crest-svg"
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Outer fine gold editorial frame */}
        <circle
          cx="50"
          cy="50"
          r="46"
          stroke="#cfa15a"
          strokeWidth="1.5"
          strokeOpacity="0.65"
          strokeDasharray="3 3"
        />

        {/* Animated emerald/gold primary seal ring */}
        <circle
          className="crest-ring-draw"
          cx="50"
          cy="50"
          r="40"
          fill={accentColor}
          fillOpacity="0.12"
          stroke={accentColor}
          strokeWidth="2.2"
        />

        {/* Subtle botanical oak arcs on left & right */}
        <path
          d="M22 62C17 53 18 41 25 33"
          stroke="#cfa15a"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />
        <path
          d="M78 62C83 53 82 41 75 33"
          stroke="#cfa15a"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeOpacity="0.7"
        />

        {/* Small stylized leaves */}
        <ellipse
          cx="19"
          cy="47"
          rx="2.3"
          ry="4.2"
          transform="rotate(-24 19 47)"
          fill={accentColor}
          fillOpacity="0.75"
        />
        <ellipse
          cx="81"
          cy="47"
          rx="2.3"
          ry="4.2"
          transform="rotate(24 81 47)"
          fill={accentColor}
          fillOpacity="0.75"
        />

        {/* Brass compass star at top */}
        <g className="crest-star">
          <path
            d="M50 11L51.9 16.1L57 18L51.9 19.9L50 25L48.1 19.9L43 18L48.1 16.1L50 11Z"
            fill="#cfa15a"
          />
        </g>

        {/* Monogram */}
        <text
          x="50"
          y="56"
          textAnchor="middle"
          fill="currentColor"
          style={{
            fontFamily: "var(--font-display)",
            fontSize: "26px",
            fontWeight: 600,
            letterSpacing: "0.02em",
          }}
        >
          {safeMonogram}
        </text>

        {/* Minimal open-book motif beneath monogram */}
        <path
          d="M34 71C39 68.5 45 68.5 50 71.5C55 68.5 61 68.5 66 71"
          stroke="#cfa15a"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M50 71.5V77"
          stroke="#cfa15a"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
};
