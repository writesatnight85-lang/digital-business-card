import React, { useState } from "react";
import { Stamp } from "lucide-react";
import { studioAudio } from "../utils/sound";

interface StampSealProps {
  stampText: string;
  onStamped?: (count: number) => void;
}

const PARTICLE_VECTORS = [
  { dx: "-34px", dy: "-26px" },
  { dx: "36px", dy: "-22px" },
  { dx: "-40px", dy: "10px" },
  { dx: "40px", dy: "12px" },
  { dx: "-18px", dy: "32px" },
  { dx: "22px", dy: "30px" },
  { dx: "0px", dy: "-36px" },
  { dx: "0px", dy: "34px" },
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
    studioAudio.playStamp();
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
        <span>{stampCount === 0 ? "Stamp Card" : "Stamp Again"}</span>

        {burstKey > 0 && (
          <span key={burstKey} className="stamp-particles" aria-hidden="true">
            {PARTICLE_VECTORS.map((vec, idx) => (
              <span
                key={idx}
                className="stamp-dot"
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
