import { describe, expect, it } from "vitest";

import { commandaryCoreBootstrapMarker } from "@commandary/core";
import { getCliBootstrapCoreMarker } from "../src/index.js";

describe("cli bootstrap", () => {
  it("uses the shared core package", () => {
    expect(getCliBootstrapCoreMarker()).toBe(commandaryCoreBootstrapMarker);
  });
});
