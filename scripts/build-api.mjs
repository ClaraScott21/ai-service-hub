import { build } from "esbuild";

await build({
  entryPoints: ["serverless/handler.ts"],
  outfile: "api/index.js",
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  target: "node18",
});

console.log("built api/index.js");
