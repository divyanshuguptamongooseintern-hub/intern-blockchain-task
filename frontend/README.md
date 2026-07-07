# Ledger & Seal — Certificate Registry Frontend

A React (Vite) app covering the same three flows as the `scripts/` folder, with
a UI instead of the command line:

- **Registry** — register issuers, create templates (registry owner only)
- **Issue** — pick a template, fill in data, see it rendered live as an actual
  certificate, sign the hash with your wallet, anchor it on-chain
- **Verify** — paste a certHash + signature + issuer public key, get a
  wax-seal stamp animation and the full issuer/certificate data back

## Setup

```bash
cd frontend
npm install
```

Edit `src/contracts/addresses.json` with the three addresses `deploy.js`
printed (or copy them straight from `../deployed-addresses.json` if you
deployed from this same machine):

```json
{
  "issuerRegistry": "0x...",
  "templateRegistry": "0x...",
  "certificateRegistry": "0x..."
}
```

Then:

```bash
npm run dev
```

Open the printed localhost URL. You'll need **MetaMask** (or another
injected-wallet extension) installed in the browser to register issuers,
create templates, or issue certificates — those need a signed transaction.
**Verify does not need a wallet** — it's a free read-only call and falls back
to a public Amoy RPC if no wallet is connected.

## Notes on how it maps to the contracts

- "Connect Wallet" also switches/adds the Polygon Amoy network (chain ID
  80002) in MetaMask automatically if you're on the wrong network.
- The Issue page looks up whether your connected wallet address is a
  registered issuer (`getIssuerIdByAddress`). If it isn't, it tells you to
  ask the registry owner to add it first.
- The certificate hash is computed client-side exactly the way the contract
  re-derives it: `keccak256(abi.encode(templateId, issuerId, dataFields))`.
  Signing uses `signer.signMessage` (EIP-191), matching `recoverSigner` in
  `CertificateRegistry.sol`.
- The wax seal animation state (`idle` / `success` / `fail`) is driven purely
  by whether `verifyCertificate` returned `isValid`.

## Building for deployment

```bash
npm run build
```

Outputs a static `dist/` folder — deployable to Vercel, Netlify, GitHub
Pages, IPFS, or any static host.
