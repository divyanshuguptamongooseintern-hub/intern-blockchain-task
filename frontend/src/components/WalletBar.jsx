import React from "react";
import { shortAddr } from "../lib/web3";

export default function WalletBar({ wallet }) {
  const { address, connect, connecting, isCorrectNetwork, error } = wallet;

  return (
    <div className="wallet-bar">
      {error && <span className="status-line error" style={{ marginTop: 0 }}>{error}</span>}
      {address ? (
        <div className="wallet-pill">
          <span className={`dot ${isCorrectNetwork ? "" : "warn"}`} />
          {isCorrectNetwork ? "Amoy" : "Wrong network"} · {shortAddr(address)}
        </div>
      ) : (
        <button className="btn btn-gold" onClick={connect} disabled={connecting}>
          {connecting ? "Connecting…" : "Connect Wallet"}
        </button>
      )}
    </div>
  );
}
