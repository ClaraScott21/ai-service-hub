import assert from "node:assert/strict";
import fs from "node:fs";
import { describe, it } from "node:test";
import { SHARED_ABI_PATH } from "../src/config";
import { loadEscrowArtifact } from "../src/services/chain";

const DEPLOYED_ESCROW = "0x94cA73ac89Dd505691e2CC50E221b8f5762d3601";

describe("loadEscrowArtifact", () => {
  it("returns the ABI and deployed address from the shared artifact on disk", () => {
    const artifact = loadEscrowArtifact();
    assert.ok(Array.isArray(artifact.abi) && artifact.abi.length > 0);
    assert.equal(artifact.address?.toLowerCase(), DEPLOYED_ESCROW.toLowerCase());
  });

  it("falls back to the bundled ABI when SHARED_ABI_PATH is missing", () => {
    const originalExistsSync = fs.existsSync;
    fs.existsSync = ((target: fs.PathLike) => {
      if (String(target) === SHARED_ABI_PATH) return false;
      return originalExistsSync(target);
    }) as typeof fs.existsSync;

    try {
      const artifact = loadEscrowArtifact();
      assert.ok(Array.isArray(artifact.abi) && artifact.abi.length > 0);
      assert.equal(artifact.address?.toLowerCase(), DEPLOYED_ESCROW.toLowerCase());
    } finally {
      fs.existsSync = originalExistsSync;
    }
  });
});
