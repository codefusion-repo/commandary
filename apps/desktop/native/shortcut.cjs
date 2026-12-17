const primary = "CommandOrControl+Shift+Space";
const alternate = "CommandOrControl+Alt+K";

function registerShortcut(shortcuts, activate, preference) {
  if (preference === "off") return { label: "Shortcut off" };
  const choices = preference === "alternate" ? [alternate] : [primary, alternate];
  for (const key of choices) {
    try {
      if (shortcuts.register(key, activate)) {
        const modifier = process.platform === "darwin" ? "Cmd" : "Ctrl";
        return {
          label: key.replace("CommandOrControl", modifier),
          release: () => shortcuts.unregister(key),
        };
      }
    } catch {
      // The desktop session may not support a particular accelerator.
    }
  }
  return { label: "Shortcut unavailable" };
}

module.exports = { registerShortcut };
