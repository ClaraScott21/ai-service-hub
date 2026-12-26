import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "frontend", "dist");
const output = path.join(root, "public");

if (!existsSync(path.join(dist, "index.html"))) {
  throw new Error("frontend/dist/index.html is missing. Run the frontend build first.");
}

rmSync(output, { recursive: true, force: true });
cpSync(dist, output, { recursive: true });
console.log("copied frontend/dist to public/");
