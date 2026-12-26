import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { metadataUriBindsTask } from "../src/services/chain";

describe("metadataUri task binding", () => {
  it("accepts a preview URL that contains the planned task id", () => {
    assert.equal(
      metadataUriBindsTask("https://example.test/preview/task_abc/", "task_abc"),
      true
    );
  });

  it("rejects a preview URL for a different task", () => {
    assert.equal(
      metadataUriBindsTask("https://example.test/preview/task_other/", "task_abc"),
      false
    );
  });
});
