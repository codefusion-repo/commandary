const { spawn } = require("node:child_process");
const { join } = require("node:path");
const { createInterface } = require("node:readline");

// The service answers one line per request, in order. Neither stream is a log.
function startReader(file, disconnected) {
  const entry = process.defaultApp ? "../src/main.ts" : "../reader.mjs";
  const child = spawn(process.execPath, [join(__dirname, entry), file], {
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    stdio: ["pipe", "pipe", "ignore"],
    windowsHide: true,
  });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  const pending = [];
  let closed = false;

  function close(unexpected = false) {
    if (closed) return;
    closed = true;
    child.stdin.end();
    if (child.exitCode === null && !child.killed) child.kill();
    for (const resolve of pending.splice(0)) resolve(null);
    if (unexpected) disconnected();
  }

  const fail = () => close(true);
  child.once("error", fail);
  child.once("close", fail);
  child.stdin.on("error", fail);
  lines.on("error", fail);
  lines.on("line", (line) => {
    if (closed) return;
    try {
      const reply = JSON.parse(line);
      const resolve = pending.shift();
      if (!resolve) return fail();
      resolve(reply);
    } catch {
      fail();
    }
  });

  return {
    close,
    request(message) {
      if (closed) return Promise.resolve(null);
      return new Promise((resolve) => {
        pending.push(resolve);
        child.stdin.write(JSON.stringify(message) + "\n");
      });
    },
  };
}

module.exports = { startReader };
