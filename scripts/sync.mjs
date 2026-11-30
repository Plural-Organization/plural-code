// Copies the parts of Plural this app is built on from a checkout of the Plural repository:
// the TypeScript client (@plural/client) and the engine helpers the main process uses to start
// and talk to plural-host. Run it after pulling Plural: PLURAL_REPO=../Plural npm run sync
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const repo = resolve(process.env.PLURAL_REPO ?? join(here, "..", "Plural"));
if (!existsSync(join(repo, "client", "src", "index.ts"))) {
  console.error(`No Plural checkout at ${repo}. Set PLURAL_REPO to one.`);
  process.exit(1);
}

// The client, whole: the protocol types, the reducer and the session client.
const client = join(here, "packages", "client");
rmSync(join(client, "src"), { recursive: true, force: true });
cpSync(join(repo, "client", "src"), join(client, "src"), { recursive: true });

// The engine helpers live in Plural's terminal client; only these files, which import nothing else.
const ENGINE = ["host-process", "agent", "credentials", "presets", "sessions", "settings", "share", "control", "options", "paths", "theme", "extras", "tools", "tunnel", "team-host"];
const engine = join(here, "packages", "engine", "src");
rmSync(engine, { recursive: true, force: true });
mkdirSync(engine, { recursive: true });
for (const name of ENGINE) cpSync(join(repo, "tui", "src", `${name}.ts`), join(engine, `${name}.ts`));
const tuiVersion = JSON.parse(readFileSync(join(repo, "tui", "package.json"), "utf8")).version;
writeFileSync(join(here, "packages", "engine", "package.json"), `${JSON.stringify({ name: "@plural/engine", version: tuiVersion, private: true, type: "module" }, null, 2)}\n`);

let commit = "unknown";
try {
  commit = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
} catch {
  // Not a git checkout.
}
writeFileSync(join(here, "packages", "SOURCE.md"), `# Where packages/ comes from\n\nCopied from Plural (\`${commit}\`) by \`npm run sync\`. Do not edit these files here: change them in Plural and sync again.\n\n- \`packages/client/src\` is Plural's \`client/src\` (\`@plural/client\`).\n- \`packages/engine/src\` is part of Plural's \`tui/src\`: ${ENGINE.map((name) => `\`${name}.ts\``).join(", ")}.\n`);
console.log(`synced packages/ from ${repo} at ${commit}`);
