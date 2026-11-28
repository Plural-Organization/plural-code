// Bundles the main process and the preload into CommonJS files Electron loads, and on a Mac with
// Swift, the on-device speech helper the composer's mic falls back to.
import { execFileSync } from "node:child_process";
import { build } from "esbuild";

const shared = { bundle: true, platform: "node", format: "cjs", target: "node22", external: ["electron"], logLevel: "warning" };
await build({ ...shared, entryPoints: ["electron/main.ts"], outfile: "dist-electron/main.cjs" });
await build({ ...shared, entryPoints: ["electron/preload.ts"], outfile: "dist-electron/preload.cjs" });

if (process.platform === "darwin") {
  try {
    execFileSync(
      "swiftc",
      ["-O", "-swift-version", "5", "native/speech.swift", "-o", "dist-electron/plural-speech", "-Xlinker", "-sectcreate", "-Xlinker", "__TEXT", "-Xlinker", "__info_plist", "-Xlinker", "native/speech-Info.plist"],
      { stdio: ["ignore", "ignore", "pipe"] },
    );
  } catch (error) {
    console.warn(`skipped the speech helper: ${error instanceof Error ? error.message.split("\n")[0] : error}`);
  }
}
