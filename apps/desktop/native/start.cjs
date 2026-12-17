const { app } = require("electron");
const { openWindow } = require("./main.cjs");

// The default Electron app consumes the script argument only in development.
openWindow(process.argv[process.defaultApp ? 2 : 1]).catch(() => {
  process.stderr.write("Could not start Commandary. Build the desktop UI first.\n");
  app.exit(1);
});
