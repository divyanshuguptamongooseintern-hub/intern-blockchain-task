import React from "react";

/**
 * state: "idle" | "success" | "fail"
 * A wax seal that stamps down onto the certificate. Success reads
 * "VERIFIED", failure reads "VOID" with a shake instead of a clean stamp.
 */
export default function SealStamp({ state = "idle" }) {
  if (state === "idle") return null;

  const isSuccess = state === "success";

  return (
    <div className="seal-stage" aria-hidden={state === "idle"}>
      <div className="ink-ripple play" style={{ borderColor: isSuccess ? "var(--seal)" : "#43301f" }} />
      <div className={`seal ${isSuccess ? "stamp-in" : "stamp-fail"}`}>
        <svg width="96" height="96" viewBox="0 0 96 96">
          <circle className="seal-ring" cx="48" cy="48" r="44" strokeWidth="3" />
          <circle cx="48" cy="48" r="37" fill="none" stroke="var(--parchment)" strokeWidth="1" opacity="0.5" />
          {/* decorative ticks around the rim */}
          {Array.from({ length: 24 }).map((_, i) => {
            const angle = (i / 24) * Math.PI * 2;
            const x1 = 48 + Math.cos(angle) * 40;
            const y1 = 48 + Math.sin(angle) * 40;
            const x2 = 48 + Math.cos(angle) * 43;
            const y2 = 48 + Math.sin(angle) * 43;
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="var(--parchment)"
                strokeWidth="1"
                opacity="0.4"
              />
            );
          })}
          <text x="48" y="44" textAnchor="middle" className="seal-text">
            {isSuccess ? "VERIFIED" : "VOID"}
          </text>
          <text x="48" y="60" textAnchor="middle" className="seal-text" style={{ fontSize: "8px", opacity: 0.85 }}>
            {isSuccess ? "ON-CHAIN" : "NO MATCH"}
          </text>
        </svg>
      </div>
    </div>
  );
}
