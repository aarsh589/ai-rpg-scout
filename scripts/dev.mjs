import http from "node:http";
import { mkdirSync, watch } from "node:fs";
import { buildSite } from "./build.mjs";
import { openLocalDatabase } from "./local-d1.mjs";

mkdirSync(".scout-local", { recursive: true });
const db = openLocalDatabase(".scout-local/scout.sqlite");
let worker;
async function refresh() {
  await buildSite();
  worker = (await import("../dist/server/index.js?revision=" + Date.now()))
    .default;
}
await refresh();
let pending;
for (const dir of ["worker", "lib", "public", "content"])
  watch(dir, { recursive: true }, () => {
    clearTimeout(pending);
    pending = setTimeout(() => refresh().catch(console.error), 200);
  });
const args = process.argv.slice(2);
const option = (flag, fallback) =>
  args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback;
const port = Number(option("--port", process.env.PORT || 3000));
http
  .createServer(async (req, res) => {
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (!key.toLowerCase().startsWith("oai-authenticated-") && value)
          headers.set(key, String(value));
      }
      const body = ["GET", "HEAD"].includes(req.method) ? undefined : req;
      const request = new Request(
        new URL(req.url, "http://" + (req.headers.host || "localhost")),
        { method: req.method, headers, body, duplex: "half" },
      );
      const response = await worker.fetch(request, { DB: db });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (error) {
      console.error(error);
      res.writeHead(500).end("The page could not be loaded.");
    }
  })
  .listen(port, option("--host", "127.0.0.1"), () =>
    console.log("AI RPG Scout is listening on port " + port),
  );
