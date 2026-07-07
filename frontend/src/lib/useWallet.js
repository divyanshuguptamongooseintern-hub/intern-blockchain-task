import { useState, useCallback, useEffect, useMemo } from "react";
import { ethers } from "ethers";
import { getBrowserProvider, ensureAmoyNetwork, AMOY_CHAIN_ID, getReadContracts } from "./web3";

const FALLBACK_PROVIDER = new ethers.JsonRpcProvider("https://rpc-amoy.polygon.technology");

export function useWallet() {
  const [address, setAddress] = useState(null);
  const [signer, setSigner] = useState(null);
  const [provider, setProvider] = useState(null);
  const [chainId, setChainId] = useState(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState(null);

  const connect = useCallback(async () => {
    setError(null);
    if (!window.ethereum) {
      setError("No wallet extension found. Install MetaMask to continue.");
      return;
    }
    setConnecting(true);
    try {
      const browserProvider = getBrowserProvider();
      await browserProvider.send("eth_requestAccounts", []);
      await ensureAmoyNetwork();

      const network = await browserProvider.getNetwork();
      const newSigner = await browserProvider.getSigner();
      const addr = await newSigner.getAddress();

      setProvider(browserProvider);
      setSigner(newSigner);
      setAddress(addr);
      setChainId(Number(network.chainId));
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setConnecting(false);
    }
  }, []);

  useEffect(() => {
    if (!window.ethereum) return;
    const handleAccountsChanged = () => connect();
    const handleChainChanged = () => connect();
    window.ethereum.on?.("accountsChanged", handleAccountsChanged);
    window.ethereum.on?.("chainChanged", handleChainChanged);
    return () => {
      window.ethereum.removeListener?.("accountsChanged", handleAccountsChanged);
      window.ethereum.removeListener?.("chainChanged", handleChainChanged);
    };
  }, [connect]);

  const isCorrectNetwork = chainId === AMOY_CHAIN_ID;

  // Read-only contracts work even without a connected wallet (falls back to
  // a public RPC), so Verify can be used by anyone without MetaMask.
  const readOnlyContracts = useMemo(
    () => getReadContracts(provider || FALLBACK_PROVIDER),
    [provider]
  );

  const writeContracts = useMemo(() => (signer ? getReadContracts(signer) : null), [signer]);

  return {
    address,
    signer,
    provider,
    chainId,
    isCorrectNetwork,
    connecting,
    error,
    connect,
    readOnlyContracts,
    writeContracts,
  };
}
