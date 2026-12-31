// Run the unmodified HTTPS callable handlers on TCP in sandboxes without Unix sockets.
const express = require("../functions/node_modules/express");
const api = require("../functions/lib/index");
const app = express();
app.use(express.json());
for (const name of ["account", "manage"])
  app.post("/demo-pikapika/asia-northeast1/" + name, api[name]);
app.listen(5001, "127.0.0.1");
