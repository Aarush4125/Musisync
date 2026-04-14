import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const desktopConfigPath = path.join(repoRoot, "apps", "desktop", "src", "generatedConfig.ts");
const prodUrl = process.env.MUSISYNC_PROD_URL;

if (!prodUrl) {
  console.error("MUSISYNC_PROD_URL is required. Example: https://musisync.onrender.com");
  process.exit(1);
}

await mkdir(path.dirname(desktopConfigPath), { recursive: true });
await writeFile(
  desktopConfigPath,
  `export const generatedConfig = {\n  prodUrl: ${JSON.stringify(prodUrl)}\n};\n`,
  "utf8"
);

const run = (command, args) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: repoRoot,
      stdio: "inherit",
      shell: process.platform === "win32"
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`${command} ${args.join(" ")} failed with code ${code}`));
    });

    child.on("error", reject);
  });

await run("pnpm", ["build:web"]);
await run("pnpm", ["--filter", "@musisync/desktop", "build"]);
await run("pnpm", ["--filter", "@musisync/desktop", "package"]);
