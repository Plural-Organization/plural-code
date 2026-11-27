// Bundles the main process and the preload into CommonJS files Electron loads.
import { build } from "esbuild";

const shared = { bundle: true, platform: "node", format: "cjs", target: "node22", external: ["electron"], logLevel: "warning" };
await build({ ...shared, entryPoints: ["electron/main.ts"], outfile: "dist-electron/main.cjs" });
await build({ ...shared, entryPoints: ["electron/preload.ts"], outfile: "dist-electron/preload.cjs" });
