import assert from "assert";
import { X402SplitRouter } from "../src/core/engine";
import { X402PaymentHandler } from "../src/x402/client";
import { X402PaymentRequirement } from "../src/types";

/**
 * End-to-end smoke tests for the kite-x402-split-router flow.
 *
 * Covers:
 * 1. Creating a pending operation through the split router.
 * 2. Generating and verifying an x402 payment receipt.
 * 3. Rejecting receipts against expired or nonce-mismatched requirements.
 * 4. Confirming that verified operations update router stats.
 */
function runTests() {
  console.log("Running test suite for kite-x402-split-router...");

  const config = {
    agentId: "test-agent-001",
    accountAddress: "0x1111111111111111111111111111111111111111",
    rpcEndpoint: "https://rpc-testnet.gokite.ai",
    settlementThreshold: 1000000n,
    timeoutMs: 5000,
  };

  const engine = new X402SplitRouter(config, "mock-private-key-12345");
  engine.initialize();

  // Test 1: Unpaid operations should be queued as PENDING with a generated id.
  const op = engine.processOperation({ action: "test_inference", query: "kite-protocol" });
  assert.strictEqual(op.status, "PENDING");
  assert.ok(op.id.startsWith("op_"));

  // Test 2: A valid receipt should bind to the configured payer and verify.
  const handler = new X402PaymentHandler("test-key", config.accountAddress);
  const requirement: X402PaymentRequirement = {
    scheme: "x402",
    network: "kite-testnet",
    chainId: 2368,
    payee: "0x2222222222222222222222222222222222222222",
    amount: 500000n,
    tokenAddress: "0x0000000000000000000000000000000000000000",
    nonce: "nonce-9988",
    expiry: Date.now() + 60000,
  };

  const receipt = handler.generateReceipt(requirement);
  assert.strictEqual(receipt.payer, config.accountAddress);
  assert.ok(handler.verifyReceipt(receipt, requirement));

  // Test 2b: Boundary check - expired requirement must not verify.
  const expiredRequirement: X402PaymentRequirement = {
    ...requirement,
    expiry: Date.now() - 1000,
  };
  assert.strictEqual(
    handler.verifyReceipt(receipt, expiredRequirement),
    false,
    "Receipt must not verify against an expired requirement"
  );

  // Test 2c: Boundary check - mismatched nonce must not verify.
  const mismatchedRequirement: X402PaymentRequirement = {
    ...requirement,
    nonce: "nonce-mismatch",
  };
  assert.strictEqual(
    handler.verifyReceipt(receipt, mismatchedRequirement),
    false,
    "Receipt must not verify when requirement nonce differs"
  );

  // Test 3: A verified receipt should transition the operation to VERIFIED
  // and increment the aggregate verified counter.
  const verifiedOp = engine.processOperation({ action: "paid_execution" }, receipt);
  assert.strictEqual(verifiedOp.status, "VERIFIED");

  const stats = engine.getStats();
  assert.strictEqual(stats.totalRecords, 2);
  assert.strictEqual(stats.verifiedCount, 1);

  console.log("✅ All kite-x402-split-router test assertions passed successfully!");
}

runTests();
