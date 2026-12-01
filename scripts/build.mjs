import { build } from "esbuild";
import { cp, mkdir, readdir, readFile } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const types = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};
const embeddedAssets = {
  name: "embedded-assets",
  setup(builder) {
    builder.onResolve({ filter: /^scout:assets$/ }, () => ({
      path: "assets",
      namespace: "scout",
    }));
    builder.onLoad({ filter: /.*/, namespace: "scout" }, async () => {
      const pub = resolve(root, "public");
      const files = await readdir(pub, {
        recursive: true,
        withFileTypes: true,
      });
      const assets = {};
      for (const file of files) {
        const mime = types[extname(file.name)];
        if (!file.isFile() || !mime) continue;
        const path = resolve(file.parentPath, file.name);
        assets["/" + relative(pub, path).replaceAll("\\", "/")] = [
          mime,
          (await readFile(path)).toString("base64"),
        ];
      }
      return {
        contents: "export default " + JSON.stringify(assets),
        loader: "js",
      };
    });
  },
};
export async function buildSite() {
  const dist = resolve(root, "dist");
  await mkdir(resolve(dist, ".openai"), { recursive: true });
  await build({
    absWorkingDir: root,
    entryPoints: ["worker/index.js"],
    outfile: "dist/server/index.js",
    bundle: true,
    format: "esm",
    target: "es2022",
    platform: "browser",
    plugins: [embeddedAssets],
    logLevel: "warning",
  });
  await cp(
    resolve(root, ".openai/hosting.json"),
    resolve(dist, ".openai/hosting.json"),
  );
  await cp(resolve(root, "drizzle"), resolve(dist, ".openai/drizzle"), {
    recursive: true,
  });
  console.log("Built the AI RPG Scout Worker and database migrations.");
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await buildSite();
