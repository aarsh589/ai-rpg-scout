import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, rmSync } from "node:fs";

const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const binding = config.d1_databases[0];
const cli = "node_modules/.bin/wrangler";
function findDatabase() {
  const output = execFileSync(cli, ["d1", "list", "--json"], { encoding: "utf8" });
  return JSON.parse(output).find(db => db.name === binding.database_name);
}

let database = findDatabase();
if (!database) {
  execFileSync(cli, ["d1", "create", binding.database_name, "--update-config=false"], { stdio: "inherit" });
  database = findDatabase();
}
if (!database?.uuid) throw new Error("Cloudflare did not return the publication database ID.");
binding.database_id = database.uuid;
const file = ".wrangler-deploy-" + process.pid + ".json";
try {
  writeFileSync(file, JSON.stringify(config), { flag: "wx" });
  const run = args => execFileSync(cli, [...args, "--config", file], { stdio: "inherit" });
  run(["d1", "migrations", "apply", "DB", "--remote"]);
  run(["deploy", "--keep-vars"]);
} finally {
  rmSync(file, { force: true });
}
