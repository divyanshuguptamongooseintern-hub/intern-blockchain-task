import React, { useState } from "react";
import { useWallet } from "./lib/useWallet";
import WalletBar from "./components/WalletBar";
import AdminPage from "./pages/AdminPage";
import IssuePage from "./pages/IssuePage";
import VerifyPage from "./pages/VerifyPage";
import { isConfigured } from "./lib/web3";

const PAGES = [
  { key: "admin", label: "Registry", index: "01" },
  { key: "issue", label: "Issue", index: "02" },
  { key: "verify", label: "Verify", index: "03" },
];

export default function App() {
  const [page, setPage] = useState("verify");
  const wallet = useWallet();

  return (
    <div className="app-shell">
      <nav className="rail">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 40 40" fill="none">
            <circle cx="20" cy="20" r="18" stroke="#b08d52" strokeWidth="1.5" />
            <circle cx="20" cy="20" r="13" stroke="#b08d52" strokeWidth="1" opacity="0.6" />
            <path d="M20 10 L23 18 L20 30 L17 18 Z" fill="#8a2a2a" />
          </svg>
          <div>
            <div className="brand-text">Ledger &amp; Seal</div>
            <div className="brand-sub">On-chain registry</div>
          </div>
        </div>

        <ul className="nav-list">
          {PAGES.map((p) => (
            <li key={p.key}>
              <button
                className={`nav-item ${page === p.key ? "active" : ""}`}
                onClick={() => setPage(p.key)}
              >
                <span className="nav-index">{p.index}</span>
                {p.label}
              </button>
            </li>
          ))}
        </ul>

        <div className="rail-bottom">
          Polygon Amoy Testnet
          <br />
          {isConfigured() ? "Contracts configured" : "⚠ Set addresses.json"}
        </div>
      </nav>

      <main className="main">
        <WalletBar wallet={wallet} />
        {page === "admin" && <AdminPage wallet={wallet} />}
        {page === "issue" && <IssuePage wallet={wallet} />}
        {page === "verify" && <VerifyPage wallet={wallet} />}
      </main>
    </div>
  );
}
