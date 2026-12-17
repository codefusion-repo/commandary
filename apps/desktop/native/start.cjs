const { app } = require("electron");
const { openWindow } = require("./main.cjs");

openWindow(process.argv[2]).catch(() => {
  process.stderr.write("Could not start Commandary. Build the desktop UI first.\n");
  app.exit(1);
});
