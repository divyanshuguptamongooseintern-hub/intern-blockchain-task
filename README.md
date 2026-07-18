# On-Chain Certificate Verification System (Polygon Amoy)

Three contracts:

- **IssuerRegistry** — issuerId, issuerName, registrationNumber, registrationType (enum: PrivateLimited, PublicLimited, LLP, LLC), dateOfEstablishment, issuerAddress (their public key), isActive.
- **TemplateRegistry** — templateId, templateFields (string[]).
- **CertificateRegistry** — templateId, issuerId, issuerPublicKey, dataFields (string[]), certHash, signature. Handles issuance and one-call verification.

## How it fits together

1. Owner registers issuers in `IssuerRegistry` (name, registration number/type, date of establishment, and the issuer's wallet address — which *is* their public key on an EVM chain).
2. Owner creates templates in `TemplateRegistry` — just an ordered list of field names (e.g. `["studentName", "courseName", "grade", "issueDate"]`).
3. Issuer builds `dataFields` matching a template, computes:
   `certHash = keccak256(abi.encode(templateId, issuerId, dataFields))`
   and signs `certHash` with their private key (EIP-191 `personal_sign`).
4. Issuer calls `issueCertificate(templateId, issuerId, issuerPublicKey, dataFields, certHash, signature)`. The contract re-derives the hash from the data and checks it matches, recovers the signer from the signature, and checks it matches the issuer's registered address — so a certificate can't be anchored with mismatched data or a forged signature.
5. Anyone can call `verifyCertificate(certHash, signature, issuerPublicKey)` — a single **view** call (no gas) that returns:
   - whether the signature is valid and the issuer is active and not revoked,
   - the full certificate (template ID, data fields, timestamps),
   - the issuer's full registry record (name, registration number/type, date of establishment),
   - the template's field list.

## Setup

```bash
npm install
cp .env.example .env
# fill in PRIVATE_KEY (deployer/owner, needs Amoy test MATIC)
```

Get Amoy test MATIC: https://faucet.polygon.technology/ or https://www.alchemy.com/faucets/polygon-amoy

## Compile

```bash
npx hardhat compile
```

(Already verified the Solidity compiles cleanly with solc 0.8.24 — no errors.)

## Deploy to Polygon Amoy

```bash
npx hardhat run scripts/deploy.js --network amoy
```

This writes `deployed-addresses.json` with all three contract addresses — every other script reads from it.

## Register an issuer

Edit the values at the top of `scripts/registerIssuer.js` (name, registration number, type, date, issuer's wallet address), then:

```bash
npx hardhat run scripts/registerIssuer.js --network amoy
```

## Create a template

Edit `templateFields` in `scripts/createTemplate.js`, then:

```bash
npx hardhat run scripts/createTemplate.js --network amoy
```

## Issue a certificate

Edit `templateId`, `issuerId`, and `dataFields` in `scripts/issueCertificate.js`, then run with the **issuer's** private key (not the deployer's):

```bash
ISSUER_PRIVATE_KEY=0xabc... npx hardhat run scripts/issueCertificate.js --network amoy
```

This prints `certHash`, `signature`, and `issuerPublicKey` — give these three to whoever holds the certificate.

## Verify a certificate

Paste `certHash`, `signature`, and `issuerPublicKey` into `scripts/verifyCertificate.js`, then:

```bash
npx hardhat run scripts/verifyCertificate.js --network amoy
```

It's a read-only call — no wallet or gas needed — and returns validity plus the full issuer + template data in one shot.

## Verifying the contracts on Polygonscan (Amoy)

You have two options.

### Option A — Automatic (recommended)

`hardhat-toolbox` already includes `@nomicfoundation/hardhat-verify`, and `hardhat.config.js` is already set up with the Amoy custom chain. Just get a free API key from https://polygonscan.com/myapikey (same account works for Amoy), put it in `.env` as `POLYGONSCAN_API_KEY`, then:

```bash
npx hardhat verify --network amoy <ISSUER_REGISTRY_ADDRESS>
npx hardhat verify --network amoy <TEMPLATE_REGISTRY_ADDRESS>
npx hardhat verify --network amoy <CERTIFICATE_REGISTRY_ADDRESS> <ISSUER_REGISTRY_ADDRESS> <TEMPLATE_REGISTRY_ADDRESS>
```

(`CertificateRegistry`'s constructor takes the other two addresses, so pass them as extra args — Hardhat handles ABI-encoding them for you.) This does the whole JSON generation + upload for you.

### Option B — Manual (paste JSON into Polygonscan's UI)

Use this if Option A fails (rate limits, API key issues, etc.) or you just want the raw file. Run:

```bash
node scripts/generateStandardJsonInput.js
```

This writes `verification-json/IssuerRegistry.json`, `TemplateRegistry.json`, and `CertificateRegistry.json` — each is a full Solidity "Standard-Json-Input" file (compiler settings baked in: v0.8.24, optimizer on, 200 runs, matching `hardhat.config.js` exactly).

Then on https://amoy.polygonscan.com:
1. Go to your deployed contract's address → **Contract** tab → **Verify and Publish**.
2. Compiler type: **Solidity (Standard-Json-Input)**.
3. Compiler version: **v0.8.24** (pick the exact nightly/commit Polygonscan lists for 0.8.24).
4. License: pick MIT (matches the `SPDX-License-Identifier` in the contracts).
5. Upload the corresponding file from `verification-json/`.
6. When it asks which contract in the file to verify, choose e.g. `contracts/CertificateRegistry.sol:CertificateRegistry`.
7. For `CertificateRegistry`, you'll also need the ABI-encoded constructor arguments (the two registry addresses) — Polygonscan's form has a field for this, or you can get the encoded value by running `npx hardhat verify` once (it prints it) even if the upload itself fails.

Do IssuerRegistry and TemplateRegistry first — their bytecode has no constructor args, so verification is simpler, and CertificateRegistry's constructor args reference their addresses anyway.

## Frontend

There's a full React (Vite) app in `frontend/` covering Registry / Issue /
Verify with a live certificate preview and a wax-seal verification animation.
See `frontend/README.md` for setup — short version:

```bash
cd frontend
npm install
# edit src/contracts/addresses.json with your deployed addresses
npm run dev
```

## Notes

- `issuerAddress` / `issuerPublicKey` throughout is the issuer's **Ethereum address**, not the raw 65-byte secp256k1 public key. On an EVM chain `ecrecover` only ever resolves a signature to an address (the address *is* derived from the public key via keccak256), so address-based verification is the standard and correct way to do this — you don't need to store or pass the raw public key anywhere on-chain.
- `issueCertificate` is deliberately permissionless (any address can submit the transaction) because the real authorization is the signature, not `msg.sender` — this lets you use a gas-sponsoring relayer if you want the issuer to never need MATIC directly. If you'd rather restrict it to `msg.sender == issuerPublicKey`, add that `require` back in.
- To revoke a certificate, the issuer calls `revokeCertificate(certHash)` from their own wallet.
# intern-blockchain-task
# Contacts
