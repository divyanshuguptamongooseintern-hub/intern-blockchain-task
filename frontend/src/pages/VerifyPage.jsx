import React, { useState } from "react";
import CertificateCard from "../components/CertificateCard";
import { REGISTRATION_TYPES, shortAddr } from "../lib/web3";

export default function VerifyPage({ wallet }) {
  const { readOnlyContracts } = wallet;

  const [verifyMode, setVerifyMode] = useState("id"); // "id" or "hash"
  const [form, setForm] = useState({ certHash: "", issuerPublicKey: "", certificateId: "" });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null); // { isValid, found, isRevoked, cert, issuerData, templateData }
  const [error, setError] = useState(null);

  async function handleVerify(e) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);
    try {
      const { certificateRegistry } = readOnlyContracts;

      if (verifyMode === "id") {
        const id = Number(form.certificateId);
        if (isNaN(id) || id <= 0) {
          throw new Error("Please enter a valid numeric Certificate ID");
        }
        const res = await certificateRegistry.verifyCertificateById(id);
        const [isValid, found, isRevoked, cert, issuerData, templateData] = res;

        setResult({
          isValid,
          found,
          isRevoked,
          cert,
          issuerData,
          templateData,
        });
      } else {
        // 1. Look up the certificate on-chain by hash alone
        const cert = await certificateRegistry.getCertificate(form.certHash);
        const found = Number(cert.issuedAt) !== 0;

        if (!found) {
          setResult({
            isValid: false,
            found: false,
            isRevoked: false,
            cert,
            issuerData: null,
            templateData: null,
          });
          return;
        }

        // 2. Now run the full verification using the signature we just fetched.
        const res = await certificateRegistry.verifyCertificate(
          form.certHash,
          cert.signature,
          form.issuerPublicKey
        );

        setResult({
          isValid: res[0],
          found: res[1],
          isRevoked: res[2],
          cert: res[3],
          issuerData: res[4],
          templateData: res[5],
        });
      }
    } catch (err) {
      setError(err.reason || err.message || String(err));
    } finally {
      setLoading(false);
    }
  }

  const sealState = loading ? "idle" : result ? (result.isValid ? "success" : "fail") : "idle";

  const certFields = result?.found
    ? result.templateData.templateFields.map((label, i) => ({ label, value: result.cert.dataFields[i] }))
    : [];

  return (
    <>
      <div className="page-header">
        <div className="page-eyebrow">Verify · 03</div>
        <h1 className="page-title">Verify a Certificate</h1>
        <p className="page-desc">
          Verify standard certificates instantly. You can query using the unique numeric Certificate ID, or paste the raw hash and original issuer public key.
        </p>
      </div>

      <div style={{ marginBottom: 25, display: "flex", gap: 10 }}>
        <button
          className={`btn ${verifyMode === "id" ? "btn-primary" : ""}`}
          style={{ border: "1px solid #b08d52" }}
          onClick={() => {
            setVerifyMode("id");
            setResult(null);
            setError(null);
          }}
        >
          Verify by Certificate ID
        </button>
        <button
          className={`btn ${verifyMode === "hash" ? "btn-primary" : ""}`}
          style={{ border: "1px solid #b08d52" }}
          onClick={() => {
            setVerifyMode("hash");
            setResult(null);
            setError(null);
          }}
        >
          Verify by Hash & Issuer
        </button>
      </div>

      <div className="two-col">
        <div className="panel">
          <h3 className="panel-title">Credentials to check</h3>
          <form onSubmit={handleVerify}>
            {verifyMode === "id" ? (
              <div className="field">
                <label>Certificate ID (numeric)</label>
                <input
                  value={form.certificateId}
                  onChange={(e) => setForm({ ...form, certificateId: e.target.value })}
                  placeholder="e.g. 1"
                  data-mono="true"
                  required
                />
              </div>
            ) : (
              <>
                <div className="field">
                  <label>Certificate hash</label>
                  <input
                    value={form.certHash}
                    onChange={(e) => setForm({ ...form, certHash: e.target.value })}
                    placeholder="0x…"
                    data-mono="true"
                    required
                  />
                </div>
                <div className="field">
                  <label>Issuer public key (address)</label>
                  <input
                    value={form.issuerPublicKey}
                    onChange={(e) => setForm({ ...form, issuerPublicKey: e.target.value })}
                    placeholder="0x…"
                    data-mono="true"
                    required
                  />
                </div>
              </>
            )}
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? "Checking…" : "Verify certificate"}
            </button>
            {error && <div className="status-line error">{error}</div>}
          </form>

          {loading && (
            <div className="verify-result">
              <div className="spinner" />
              <div className="verify-reason">Fetching the certificate and checking the registry…</div>
            </div>
          )}

          {result && !loading && (
            <div className="verify-result">
              <div className={`verify-verdict ${result.isValid ? "ok" : "fail"}`}>
                {result.isValid ? "Certificate verified" : "Verification failed"}
              </div>
              <div className="verify-reason">
                {!result.found && "No certificate anchored under this ID/hash. "}
                {result.found && result.isRevoked && "This certificate has been revoked by its issuer. "}
                {result.found && !result.isRevoked && !result.issuerData.isActive &&
                   "The active issuer is not active in the registry. "}
                {result.isValid && "Signature recovers to the authorized signer, and current custodian is in good standing."}
              </div>

              {result.found && (
                <table className="data-table" style={{ width: "100%" }}>
                  <tbody>
                    <tr>
                      <td>Current Issuer</td>
                      <td>{result.issuerData.issuerAddress.toLowerCase() === result.cert.originalIssuerPublicKey.toLowerCase() ? result.issuerData.issuerName : `Authorized Record (${result.issuerData.issuerName})`}</td>
                    </tr>
                    {result.cert.originalIssuerPublicKey.toLowerCase() !== result.issuerData.issuerAddress.toLowerCase() && (
                      <tr>
                        <td>Original Signing Address</td>
                        <td>{shortAddr(result.cert.originalIssuerPublicKey)}</td>
                      </tr>
                    )}
                    <tr><td>Verified Address</td><td>{shortAddr(result.issuerData.issuerAddress)}</td></tr>
                    <tr><td>Registration No.</td><td>{result.issuerData.registrationNumber}</td></tr>
                    <tr><td>Registration type</td><td>{REGISTRATION_TYPES[Number(result.issuerData.registrationType)]}</td></tr>
                    <tr><td>Established</td><td>{new Date(Number(result.issuerData.dateOfEstablishment) * 1000).toLocaleDateString()}</td></tr>
                    <tr><td>Template</td><td>#{result.cert.templateId.toString()}</td></tr>
                    <tr><td>Issued</td><td>{new Date(Number(result.cert.issuedAt) * 1000).toLocaleString()}</td></tr>
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>

        {result?.found ? (
          <CertificateCard
            title="Certificate of Record"
            fields={certFields}
            issuerName={result.issuerData.issuerName}
            issuerAddress={result.issuerData.issuerAddress}
            certHash={verifyMode === "id" ? result.cert.certHash : form.certHash}
            issuedAt={new Date(Number(result.cert.issuedAt) * 1000).toLocaleString()}
            sealState={sealState}
            certificateId={result.cert.certificateId.toString()}
          />
        ) : (
          <div className="empty-state">The certificate will render here once verified.</div>
        )}
      </div>
    </>
  );
}
