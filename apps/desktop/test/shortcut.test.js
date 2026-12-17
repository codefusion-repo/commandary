import { expect, it, vi } from "vitest";
import shortcuts from "../native/shortcut.cjs";

it("falls back on collision and releases only the acquired accelerator", () => {
  const launch = vi.fn();
  const register = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
  const unregister = vi.fn();
  const binding = shortcuts.registerShortcut({ register, unregister }, launch);
  expect(register.mock.calls).toEqual([
    ["CommandOrControl+Shift+Space", launch],
    ["CommandOrControl+Alt+K", launch],
  ]);
  register.mock.calls[1][1]();
  expect(launch).toHaveBeenCalledOnce();
  binding.release();
  expect(unregister.mock.calls).toEqual([["CommandOrControl+Alt+K"]]);
});

it("keeps manual launch available when disabled or unsupported", () => {
  const register = vi.fn(() => { throw new Error("Unavailable"); });
  const launch = vi.fn();
  expect(shortcuts.registerShortcut({ register }, launch, "off").label).toBe("Shortcut off");
  expect(register).not.toHaveBeenCalled();
  expect(shortcuts.registerShortcut({ register }, launch, "alternate").label)
    .toBe("Shortcut unavailable");
  expect(register).toHaveBeenCalledExactlyOnceWith("CommandOrControl+Alt+K", launch);
  expect(launch).not.toHaveBeenCalled();
});
