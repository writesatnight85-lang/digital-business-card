import React, { useState } from "react";
import { Stamp } from "lucide-react";
import { studioAudio } from "../utils/sound";

interface StampSealProps {
  stampText: string;
  onStamped?: (combo: number) => void;
}

const PARTICLE_VECTORS = [
  { dx: "-44px", dy: "-32px", star: true },
  { dx: "44px", dy: "-28px", star: false },
  { dx: "-48px", dy: "12px", star: false },
  { dx: "48px", dy: "14px", star: true },
  { dx: "-22px", dy: "38px", star: false },
  { dx: "26px", dy: "36px", star: true },
  { dx: "0px", dy: "-44px", star: true },
  { dx: "0px", dy: "40px", star: false },
  { dx: "-30px", dy: "-42px", star: false },
  { dx: "32px", dy: "-40px", star: true },
];

export const StampSeal: React.FC<StampSealProps> = ({
  stampText,
  onStamped,
}) => {
  const [stampCount, setStampCount] = useState(0);
  const [burstKey, setBurstKey] = useState(0);

  const handlePressStamp = () => {
    const next = stampCount + 1;
    setStampCount(next);
    setBurstKey((k) => k + 1);
    studioAudio.playStamp(next);
    onStamped?.(next);
  };

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <button
        type="button"
        id="btn-principal-stamp"
        className="stamp-trigger-btn"
        onClick={handlePressStamp}
        aria-label="Press the Principal's studio stamp"
      >
        <Stamp size={15} />
        <span>
          {stampCount === 0
            ? "Stamp Card"
            : stampCount >= 3
              ? `Combo ×${stampCount}!`
              : "Stamp Again"}
        </span>

        {burstKey > 0 && (
          <span key={burstKey} className="stamp-particles" aria-hidden="true">
            {PARTICLE_VECTORS.map((vec, idx) => (
              <span
                key={idx}
                className={`stamp-dot ${vec.star ? "is-star" : ""}`}
                style={
                  {
                    "--dx": vec.dx,
                    "--dy": vec.dy,
                  } as React.CSSProperties
                }
              />
            ))}
          </span>
        )}
      </button>

      {stampCount > 0 && (
        <span key={stampCount} className="stamped-ink-mark" role="status">
          {stampText}
        </span>
      )}
    </div>
  );
};
