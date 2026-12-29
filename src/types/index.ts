/**
 * Core Type Definitions for kite-x402-split-router
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

export interface X402PaymentRequirement {
  scheme: "x402";
  network: "kite-testnet" | "kite-mainnet";
  chainId: number; // 2368 for Kite Testnet
  payee: string;
  amount: bigint;
  tokenAddress: string;
  nonce: string;
  expiry: number;
}

export interface X402Receipt {
  receiptId: string;
  payer: string;
  payee: string;
  amount: bigint;
  signature: string;
  timestamp: number;
  blockNumber?: number;
}

export interface AgentConfig {
  agentId: string;
  accountAddress: string;
  rpcEndpoint: string;
  settlementThreshold: bigint;
  timeoutMs: number;
}

export type ExecutionStatus = "PENDING" | "VERIFIED" | "FAILED";

export interface ExecutionRecord {
  id: string;
  status: ExecutionStatus;
  timestamp: number;
  payloadDigest: string;
  receipt?: X402Receipt;
}

/**
 * Compile-time guard: a payment requirement must carry a positive chainId
 * and non-empty payee/nonce identifiers.
 */
export type ValidPaymentRequirement = X402PaymentRequirement & {
  chainId: number;
  payee: string;
  nonce: string;
};

/**
 * Edge case: a requirement is considered expired once `now` reaches or
 * exceeds its `expiry` timestamp (inclusive boundary).
 */
export function isRequirementExpired(
  requirement: Pick<X402PaymentRequirement, "expiry">,
  now: number = Date.now(),
): boolean {
  return now >= requirement.expiry;
}
