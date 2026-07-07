import React, { useState, useEffect, useCallback } from "react";
import { REGISTRATION_TYPES, shortAddr } from "../lib/web3";

export default function AdminPage({ wallet }) {
  const { writeContracts, readOnlyContracts, address } = wallet;

  const [issuerForm, setIssuerForm] = useState({
    issuerName: "",
    registrationNumber: "",
    registrationType: 0,
    dateOfEstablishment: "",
    issuerAddress: "",
  });
  const [issuerStatus, setIssuerStatus] = useState(null);
  const [issuerBusy, setIssuerBusy] = useState(false);

  const [templateFields, setTemplateFields] = useState(["studentName", "courseName", "grade", "issueDate"]);
  const [templateStatus, setTemplateStatus] = useState(null);
  const [templateBusy, setTemplateBusy] = useState(false);

  const [issuers, setIssuers] = useState([]);
  const [templates, setTemplates] = useState([]);

  const loadRegistries = useCallback(async () => {
    try {
      const { issuerRegistry, templateRegistry } = readOnlyContracts;
      const issuerCount = Number(await issuerRegistry.issuerCount());
      const loadedIssuers = [];
      for (let i = 1; i <= issuerCount; i++) {
        loadedIssuers.push(await issuerRegistry.getIssuer(i));
      }
      setIssuers(loadedIssuers);

      const templateCount = Number(await templateRegistry.templateCount());
      const loadedTemplates = [];
      for (let i = 1; i <= templateCount; i++) {
        loadedTemplates.push(await templateRegistry.getTemplate(i));
      }
      setTemplates(loadedTemplates);
    } catch (e) {
      // Contracts likely not deployed/configured yet - fail quietly on load.
      console.warn("Could not load registries:", e.message);
    }
  }, [readOnlyContracts]);

  useEffect(() => {
    loadRegistries();
  }, [loadRegistries]);

  async function submitIssuer(e) {
    e.preventDefault();
    setIssuerStatus(null);
    if (!writeContracts) {
      setIssuerStatus({ type: "error", text: "Connect your wallet first (must be the registry owner)." });
      return;
    }
    setIssuerBusy(true);
    try {
      const dateTs = Math.floor(new Date(issuerForm.dateOfEstablishment).getTime() / 1000);
      const tx = await writeContracts.issuerRegistry.registerIssuer(
        issuerForm.issuerName,
        issuerForm.registrationNumber,
        Number(issuerForm.registrationType),
        dateTs,
        issuerForm.issuerAddress
      );
      setIssuerStatus({ type: "pending", text: `Transaction sent: ${tx.hash}` });
      await tx.wait();
      setIssuerStatus({ type: "ok", text: `Issuer registered. Tx: ${tx.hash}` });
      setIssuerForm({ issuerName: "", registrationNumber: "", registrationType: 0, dateOfEstablishment: "", issuerAddress: "" });
      loadRegistries();
    } catch (err) {
      setIssuerStatus({ type: "error", text: err.reason || err.message || String(err) });
    } finally {
      setIssuerBusy(false);
    }
  }

  async function submitTemplate(e) {
    e.preventDefault();
    setTemplateStatus(null);
    if (!writeContracts) {
      setTemplateStatus({ type: "error", text: "Connect your wallet first (must be the registry owner)." });
      return;
    }
    const cleanFields = templateFields.map((f) => f.trim()).filter(Boolean);
    if (cleanFields.length === 0) {
      setTemplateStatus({ type: "error", text: "Add at least one field." });
      return;
    }
    setTemplateBusy(true);
    try {
      const tx = await writeContracts.templateRegistry.createTemplate(cleanFields);
      setTemplateStatus({ type: "pending", text: `Transaction sent: ${tx.hash}` });
      await tx.wait();
      setTemplateStatus({ type: "ok", text: `Template created. Tx: ${tx.hash}` });
      loadRegistries();
    } catch (err) {
      setTemplateStatus({ type: "error", text: err.reason || err.message || String(err) });
    } finally {
      setTemplateBusy(false);
    }
  }

  function updateField(idx, value) {
    setTemplateFields((prev) => prev.map((f, i) => (i === idx ? value : f)));
  }
  function addField() {
    setTemplateFields((prev) => [...prev, ""]);
  }
  function removeField(idx) {
    setTemplateFields((prev) => prev.filter((_, i) => i !== idx));
  }

  return (
    <>
      <div className="page-header">
        <div className="page-eyebrow">Registry · 01</div>
        <h1 className="page-title">Issuers &amp; Templates</h1>
        <p className="page-desc">
          Register the organizations allowed to issue certificates, and define the templates
          they can issue against. Both actions are restricted to the registry owner's wallet.
        </p>
      </div>

      <div className="two-col">
        <div>
          <div className="panel">
            <h3 className="panel-title">Register an issuer</h3>
            <p className="panel-sub">Adds a corporate identity + public key to IssuerRegistry.</p>
            <form onSubmit={submitIssuer}>
              <div className="field">
                <label>Issuer name</label>
                <input
                  value={issuerForm.issuerName}
                  onChange={(e) => setIssuerForm({ ...issuerForm, issuerName: e.target.value })}
                  placeholder="Acme Skills Academy Pvt Ltd"
                  required
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Registration number</label>
                  <input
                    value={issuerForm.registrationNumber}
                    onChange={(e) => setIssuerForm({ ...issuerForm, registrationNumber: e.target.value })}
                    placeholder="U74999MH2020PTC123456"
                    data-mono="true"
                    required
                  />
                </div>
                <div className="field">
                  <label>Registration type</label>
                  <select
                    value={issuerForm.registrationType}
                    onChange={(e) => setIssuerForm({ ...issuerForm, registrationType: e.target.value })}
                  >
                    {REGISTRATION_TYPES.map((t, i) => (
                      <option key={i} value={i}>{t}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Date of establishment</label>
                  <input
                    type="date"
                    value={issuerForm.dateOfEstablishment}
                    onChange={(e) => setIssuerForm({ ...issuerForm, dateOfEstablishment: e.target.value })}
                    required
                  />
                </div>
                <div className="field">
                  <label>Issuer wallet address (public key)</label>
                  <input
                    value={issuerForm.issuerAddress}
                    onChange={(e) => setIssuerForm({ ...issuerForm, issuerAddress: e.target.value })}
                    placeholder="0x..."
                    data-mono="true"
                    required
                  />
                </div>
              </div>
              <button className="btn btn-primary" type="submit" disabled={issuerBusy}>
                {issuerBusy ? "Registering…" : "Register issuer"}
              </button>
              {issuerStatus && <div className={`status-line ${issuerStatus.type}`}>{issuerStatus.text}</div>}
            </form>
          </div>
        </div>

        <div>
          <div className="panel">
            <h3 className="panel-title">Create a template</h3>
            <p className="panel-sub">Ordered field names a certificate must supply for this template.</p>
            <form onSubmit={submitTemplate}>
              <div className="field">
                <label>Template fields</label>
              </div>
              {templateFields.map((f, i) => (
                <div key={i} style={{ display: "flex", gap: 8, marginBottom: 10 }}>
                  <input
                    value={f}
                    onChange={(e) => updateField(i, e.target.value)}
                    placeholder={`field ${i + 1}, e.g. studentName`}
                    data-mono="true"
                    style={{ flex: 1 }}
                  />
                  <button type="button" className="btn btn-ghost" onClick={() => removeField(i)}>
                    ✕
                  </button>
                </div>
              ))}
              <button type="button" className="btn btn-ghost" onClick={addField} style={{ marginBottom: 16 }}>
                + Add field
              </button>
              <br />
              <button className="btn btn-primary" type="submit" disabled={templateBusy}>
                {templateBusy ? "Creating…" : "Create template"}
              </button>
              {templateStatus && <div className={`status-line ${templateStatus.type}`}>{templateStatus.text}</div>}
            </form>
          </div>
        </div>
      </div>

      <div className="two-col" style={{ marginTop: 28 }}>
        <div className="panel">
          <h3 className="panel-title">Registered issuers</h3>
          {issuers.length === 0 ? (
            <div className="empty-state">No issuers registered yet.</div>
          ) : (
            <table className="data-table">
              <tbody>
                {issuers.map((iss) => (
                  <tr key={iss.issuerId.toString()}>
                    <td>#{iss.issuerId.toString()}</td>
                    <td>
                      {iss.issuerName} — {REGISTRATION_TYPES[Number(iss.registrationType)]}
                      <br />
                      <span style={{ color: "var(--ink-text-muted)" }}>{shortAddr(iss.issuerAddress)}</span>
                      {!iss.isActive && <span className="chip" style={{ marginLeft: 8 }}>inactive</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="panel">
          <h3 className="panel-title">Templates</h3>
          {templates.length === 0 ? (
            <div className="empty-state">No templates created yet.</div>
          ) : (
            <table className="data-table">
              <tbody>
                {templates.map((t) => (
                  <tr key={t.templateId.toString()}>
                    <td>#{t.templateId.toString()}</td>
                    <td>{t.templateFields.join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
