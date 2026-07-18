import React from "react";
import SealStamp from "./SealStamp";

/**
 * fields: [{ label, value }]
 * sealState: "idle" | "success" | "fail" - drives the verification stamp
 */
export default function CertificateCard({
  title = "Certificate of Record",
  eyebrow = "This certifies that",
  fields = [],
  issuerName,
  issuerAddress,
  certHash,
  issuedAt,
  sealState = "idle",
  certificateId,
}) {
  return (
    <div className="cert-wrap">
      <div className="certificate">
        <SealStamp state={sealState} />
        <div className="cert-inner">
          <div className="cert-eyebrow">{eyebrow}</div>
          <h2 className="cert-title">{title}</h2>
          <div className="cert-rule" />

          {fields.length > 0 ? (
            <div className="cert-fields">
              {fields.map((f, i) => (
                <div className="cert-field" key={i}>
                  <span className="cert-field-label">{f.label}</span>
                  <span className="cert-field-value">{f.value || "—"}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="cert-fields">
              <div className="cert-field">
                <span className="cert-field-label">No fields yet</span>
                <span className="cert-field-value">—</span>
              </div>
            </div>
          )}

          <div className="cert-footer">
            <div className="cert-meta">
              {certificateId && (
                <>
                  <b>Certificate ID</b> {certificateId}
                  <br />
                </>
              )}
              {certHash && (
                <>
                  <b>Hash</b> {certHash}
                  <br />
                </>
              )}
              {issuedAt && (
                <>
                  <b>Issued</b> {issuedAt}
                </>
              )}
            </div>
            <div className="cert-issuer">
              <div className="cert-issuer-name">{issuerName || "Unregistered Issuer"}</div>
              <div className="cert-issuer-label">
                {issuerAddress || "issuer address"}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
