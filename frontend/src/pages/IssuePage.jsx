import React, { useState, useEffect, useCallback } from "react";
import CertificateCard from "../components/CertificateCard";
import { computeCertHash, ethers, REGISTRATION_TYPES } from "../lib/web3";

export default function IssuePage({ wallet }) {
  const { writeContracts, readOnlyContracts, address, signer } = wallet;

  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState(null);
  const [values, setValues] = useState({});
  const [issuer, setIssuer] = useState(null); // registry record for connected address
  const [issuerId, setIssuerId] = useState(0);

  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState(null); // { certificateId, certHash, signature, issuerPublicKey }

  const [migrationForm, setMigrationForm] = useState({ newIssuer: "" });
  const [migrationBusy, setMigrationBusy] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState(null);

  const loadTemplates = useCallback(async () => {
    try {
      const { templateRegistry } = readOnlyContracts;
      const count = Number(await templateRegistry.templateCount());
      const list = [];
      for (let i = 1; i <= count; i++) list.push(await templateRegistry.getTemplate(i));
      setTemplates(list);
      if (list.length > 0 && templateId === null) setTemplateId(Number(list[0].templateId));
    } catch (e) {
      console.warn("Could not load templates:", e.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readOnlyContracts]);

  useEffect(() => { loadTemplates(); }, [loadTemplates]);

  useEffect(() => {
    async function lookupIssuer() {
      if (!address) { setIssuer(null); setIssuerId(0); return; }
      try {
        const id = Number(await readOnlyContracts.issuerRegistry.getIssuerIdByAddress(address));
        setIssuerId(id);
        if (id > 0) {
          setIssuer(await readOnlyContracts.issuerRegistry.getIssuer(id));
        } else {
          setIssuer(null);
        }
      } catch (e) {
        console.warn(e.message);
      }
    }
    lookupIssuer();
  }, [address, readOnlyContracts]);

  const activeTemplate = templates.find((t) => Number(t.templateId) === Number(templateId));
  const templateFields = activeTemplate ? activeTemplate.templateFields : [];

  function updateValue(fieldName, v) {
    setValues((prev) => ({ ...prev, [fieldName]: v }));
  }

  const previewFields = templateFields.map((f) => ({ label: f, value: values[f] || "" }));

  async function handleIssue(e) {
    e.preventDefault();
    setStatus(null);
    setIssued(null);

    if (!signer) {
      setStatus({ type: "error", text: "Connect your wallet first." });
      return;
    }
    if (!issuerId) {
      setStatus({ type: "error", text: "Connected wallet is not a registered issuer address." });
      return;
    }
    if (!activeTemplate) {
      setStatus({ type: "error", text: "Select a template." });
      return;
    }

    const dataFields = templateFields.map((f) => values[f] || "");
    if (dataFields.some((v) => !v)) {
      setStatus({ type: "error", text: "Fill in every field before issuing." });
      return;
    }

    setBusy(true);
    try {
      const certHash = computeCertHash(templateId, issuerId, dataFields);

      setStatus({ type: "pending", text: "Sign the certificate hash in your wallet…" });
      const signature = await signer.signMessage(ethers.getBytes(certHash));

      setStatus({ type: "pending", text: "Confirm the transaction to anchor it on-chain…" });
      const tx = await writeContracts.certificateRegistry.issueCertificate(
        templateId,
        issuerId,
        address,
        dataFields,
        certHash,
        signature
      );
      setStatus({ type: "pending", text: `Transaction sent: ${tx.hash}` });
      const receipt = await tx.wait();

      const event = receipt.logs
        .map((l) => {
          try { return writeContracts.certificateRegistry.interface.parseLog(l); } catch { return null; }
        })
        .find((e) => e && e.name === "CertificateIssued");

      const certificateId = event ? event.args.certificateId.toString() : "Unknown";

      setStatus({ type: "ok", text: `Certificate anchored on-chain. Tx: ${tx.hash}` });
      setIssued({ certificateId, certHash, signature, issuerPublicKey: address });
    } catch (err) {
      setStatus({ type: "error", text: err.reason || err.message || String(err) });
    } finally {
      setBusy(false);
    }
  }

  async function handleMigrate(e) {
    e.preventDefault();
    setMigrationStatus(null);

    if (!signer) {
      setMigrationStatus({ type: "error", text: "Connect your wallet first." });
      return;
    }

    setMigrationBusy(true);
    try {
      setMigrationStatus({ type: "pending", text: "Verifying target address..." });
      const isActive = await readOnlyContracts.issuerRegistry.isAddressActiveIssuer(migrationForm.newIssuer);
      if (!isActive) {
        setMigrationStatus({
          type: "error",
          text: "The public key that you have entered for the update is not an issuer."
        });
        setMigrationBusy(false);
        return;
      }

      setMigrationStatus({ type: "pending", text: "Confirm the transaction to migrate all certificates..." });
      const tx = await writeContracts.certificateRegistry.migrateIssuer(migrationForm.newIssuer);
      setMigrationStatus({ type: "pending", text: `Transaction sent: ${tx.hash}` });
      await tx.wait();

      setMigrationStatus({ type: "ok", text: `All certificates successfully migrated to: ${migrationForm.newIssuer}. Tx: ${tx.hash}` });
      setMigrationForm({ newIssuer: "" });
    } catch (err) {
      setMigrationStatus({ type: "error", text: err.reason || err.message || String(err) });
    } finally {
      setMigrationBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div className="page-eyebrow">Issue · 02</div>
        <h1 className="page-title">Issue a Certificate</h1>
        <p className="page-desc">
          Pick a template, fill in the data. The hash and signature are generated
          from exactly what you type, so the preview on the right is what gets sealed on-chain.
        </p>
      </div>

      {issuer ? (
        <div className="chip" style={{ marginBottom: 20 }}>
          Signing as #{issuerId} · {issuer.issuerName} ({REGISTRATION_TYPES[Number(issuer.registrationType)]})
        </div>
      ) : address ? (
        <div className="status-line error" style={{ marginBottom: 20 }}>
          This wallet ({address}) is not registered as an issuer. Ask the registry owner to add it in Admin.
        </div>
      ) : null}

      <div className="two-col">
        <div>
          <div className="panel">
            <h3 className="panel-title">Certificate data</h3>
            <p className="panel-sub">Values entered here map directly onto the template's fields, in order.</p>

            <form onSubmit={handleIssue}>
              <div className="field">
                <label>Template</label>
                <select value={templateId ?? ""} onChange={(e) => setTemplateId(Number(e.target.value))}>
                  {templates.length === 0 && <option value="">No templates yet</option>}
                  {templates.map((t) => (
                    <option key={t.templateId.toString()} value={Number(t.templateId)}>
                      #{t.templateId.toString()} — {t.templateFields.join(", ")}
                    </option>
                  ))}
                </select>
              </div>

              {templateFields.map((f) => (
                <div className="field" key={f}>
                  <label>{f}</label>
                  <input value={values[f] || ""} onChange={(e) => updateValue(f, e.target.value)} placeholder={f} />
                </div>
              ))}

              <button className="btn btn-primary" type="submit" disabled={busy || !activeTemplate}>
                {busy ? "Working…" : "Sign & issue on-chain"}
              </button>
              {status && <div className={`status-line ${status.type}`}>{status.text}</div>}

              {issued && (
                <div className="status-line ok" style={{ marginTop: 10 }}>
                  Give these details to the holder for verification:
                  <br />
                  <b>Certificate ID:</b> {issued.certificateId}
                  <br />
                  <b>certHash:</b> {issued.certHash}
                  <br />
                  <b>signature:</b> {issued.signature}
                  <br />
                  <b>issuerPublicKey:</b> {issued.issuerPublicKey}
                </div>
              )}
            </form>
          </div>

          {address && (
            <div className="panel" style={{ marginTop: 30 }}>
              <h3 className="panel-title">Migrate All Certificates (Bulk)</h3>
              <p className="panel-sub">Change the active custodian key for all your certificates. Only the current issuer can perform this action.</p>

              <form onSubmit={handleMigrate}>
                <div className="field">
                  <label>New Issuer Address</label>
                  <input 
                    value={migrationForm.newIssuer} 
                    onChange={(e) => setMigrationForm({ ...migrationForm, newIssuer: e.target.value })} 
                    placeholder="0x…" 
                    data-mono="true"
                    required 
                  />
                </div>

                <button className="btn btn-primary" type="submit" disabled={migrationBusy}>
                  {migrationBusy ? "Migrating…" : "Migrate All Certificates"}
                </button>
                {migrationStatus && <div className={`status-line ${migrationStatus.type}`}>{migrationStatus.text}</div>}
              </form>
            </div>
          )}
        </div>

        <CertificateCard
          title={activeTemplate ? "Certificate of Record" : "Select a template"}
          fields={previewFields}
          issuerName={issuer?.issuerName}
          issuerAddress={address}
          certHash={issued?.certHash}
          issuedAt={issued ? new Date().toLocaleString() : null}
          sealState={issued ? "success" : "idle"}
          certificateId={issued?.certificateId}
        />
      </div>
    </>
  );
}
