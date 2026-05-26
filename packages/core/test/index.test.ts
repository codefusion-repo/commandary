import { describe, expect, it } from "vitest";

import { commandaryCoreBootstrapMarker } from "../src/index.js";

describe("core bootstrap", () => {
  it("exports the shared core package marker", () => {
    expect(commandaryCoreBootstrapMarker).toBe("commandary-core");
  });
});
