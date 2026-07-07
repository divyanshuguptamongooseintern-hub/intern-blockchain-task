import React, { useState } from "react";
import CertificateCard from "../components/CertificateCard";
import { REGISTRATION_TYPES, shortAddr } from "../lib/web3";

export default function VerifyPage({ wallet }) {
  const { readOnlyContracts } = wallet;

  const [form, setForm] = useState({ certHash: "", issuerPublicKey: "" });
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

      // 1. Look up the certificate on-chain by hash alone — the signature
      //    (and everything else) is already stored there, so the holder
      //    never has to re-paste it.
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
          Paste the certificate hash and the issuer's public key. The signature and every
          other detail are pulled straight from the chain — this is a free read-only check
          that confirms the signature, confirms the issuer is active in the registry, and
          returns everything in one shot.
        </p>
      </div>

      <div className="two-col">
        <div className="panel">
          <h3 className="panel-title">Credentials to check</h3>
          <form onSubmit={handleVerify}>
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
                {!result.found && "No certificate anchored under this hash. "}
                {result.found && result.isRevoked && "This certificate has been revoked by its issuer. "}
                {result.found && !result.isRevoked && !result.issuerData.isActive &&
                  "The claimed issuer is not active in the registry. "}
                {result.isValid && "Signature matches the claimed issuer, who is active and in good standing."}
              </div>

              {result.found && (
                <table className="data-table" style={{ width: "100%" }}>
                  <tbody>
                    <tr><td>Issuer</td><td>{result.issuerData.issuerName}</td></tr>
                    <tr><td>Registration No.</td><td>{result.issuerData.registrationNumber}</td></tr>
                    <tr><td>Registration type</td><td>{REGISTRATION_TYPES[Number(result.issuerData.registrationType)]}</td></tr>
                    <tr><td>Established</td><td>{new Date(Number(result.issuerData.dateOfEstablishment) * 1000).toLocaleDateString()}</td></tr>
                    <tr><td>Issuer address</td><td>{shortAddr(result.issuerData.issuerAddress)}</td></tr>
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
            certHash={form.certHash}
            issuedAt={new Date(Number(result.cert.issuedAt) * 1000).toLocaleString()}
            sealState={sealState}
          />
        ) : (
          <div className="empty-state">The certificate will render here once verified.</div>
        )}
      </div>
    </>
  );
}
