import { ethers } from "ethers";
import addresses from "../contracts/addresses.json";
import IssuerRegistryAbi from "../contracts/abis/IssuerRegistry.json";
import TemplateRegistryAbi from "../contracts/abis/TemplateRegistry.json";
import CertificateRegistryAbi from "../contracts/abis/CertificateRegistry.json";

export const AMOY_CHAIN_ID = 91562037;
export const AMOY_CHAIN_ID_HEX = "0x5752035";

export const AMOY_NETWORK_PARAMS = {
  chainId: AMOY_CHAIN_ID_HEX,
  chainName: "MST Testnet",
  nativeCurrency: { name: "MST TESTNET", symbol: "tMSTC", decimals: 18 },
  rpcUrls: ["https://testnetrpc.mstblockchain.com"],
  blockExplorerUrls: ["https://testnet.mstscan.com"],
};

export const REGISTRATION_TYPES = ["Private Limited", "Public Limited", "LLP", "LLC"];

export const CONTRACT_ADDRESSES = addresses;

export function isConfigured() {
  const zero = "0x0000000000000000000000000000000000000000";
  return (
    addresses.issuerRegistry !== zero &&
    addresses.templateRegistry !== zero &&
    addresses.certificateRegistry !== zero
  );
}

export function getBrowserProvider() {
  if (!window.ethereum) return null;
  return new ethers.BrowserProvider(window.ethereum);
}

export async function ensureAmoyNetwork() {
  if (!window.ethereum) throw new Error("No wallet found");
  const currentChainId = await window.ethereum.request({ method: "eth_chainId" });
  if (currentChainId === AMOY_CHAIN_ID_HEX) return;

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: AMOY_CHAIN_ID_HEX }],
    });
  } catch (switchError) {
    if (switchError.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [AMOY_NETWORK_PARAMS],
      });
    } else {
      throw switchError;
    }
  }
}

export function getReadContracts(providerOrSigner) {
  return {
    issuerRegistry: new ethers.Contract(addresses.issuerRegistry, IssuerRegistryAbi, providerOrSigner),
    templateRegistry: new ethers.Contract(addresses.templateRegistry, TemplateRegistryAbi, providerOrSigner),
    certificateRegistry: new ethers.Contract(
      addresses.certificateRegistry,
      CertificateRegistryAbi,
      providerOrSigner
    ),
  };
}

/**
 * Must exactly match the on-chain check in CertificateRegistry.issueCertificate:
 *   keccak256(abi.encode(templateId, issuerId, dataFields))
 */
export function computeCertHash(templateId, issuerId, dataFields) {
  const coder = ethers.AbiCoder.defaultAbiCoder();
  const encoded = coder.encode(["uint256", "uint256", "string[]"], [templateId, issuerId, dataFields]);
  return ethers.keccak256(encoded);
}

export function shortAddr(addr) {
  if (!addr) return "";
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export { ethers };
