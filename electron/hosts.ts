// Sessions this app hosts: each one is a `plural-host host` process in a project folder, started
// and configured the way the terminal client does it, so both share the saved model and keys.
import { userInfo } from "node:os";
import { planAgent } from "../packages/engine/src/agent";
import { loadKeys } from "../packages/engine/src/credentials";
import { freePort, startLocalHost, type HostHandle } from "../packages/engine/src/host-process";
import { setPresets, toConfig } from "../packages/engine/src/presets";
import { listSessions, type SessionInfo } from "../packages/engine/src/sessions";
import { loadSettings } from "../packages/engine/src/settings";
import { lanAddress, shareLaunch } from "../packages/engine/src/share";

export interface Hosted {
  room: string;
  folder: string;
  hostLink: string;
  guestLink: string;
  note: string | null;
  /** Through a relay, so invites work beyond this computer. */
  shared: boolean;
}

export type Share = "relay" | "local";

interface Entry {
  handle: HostHandle;
  folder: string;
  note: string | null;
  shared: boolean;
}

/** The Plural relay lets a computer open five rooms at once; one is left for the terminal client. */
export const MAX_HOSTED = 4;

export class Hosts {
  private readonly running = new Map<string, Entry>();
  private readonly used = new Map<string, number>();

  /** The room the person is looking at now, so it is the last to be closed for room. */
  touch(room: string): void {
    if (this.running.has(room)) this.used.set(room, Date.now());
  }

  /** Stops the least recently looked-at sessions until one more fits; says which it stopped. */
  private async makeRoom(keep: string | null): Promise<string[]> {
    const stopped: string[] = [];
    while (this.running.size >= MAX_HOSTED) {
      const oldest = [...this.running.keys()].filter((room) => room !== keep).sort((a, b) => (this.used.get(a) ?? 0) - (this.used.get(b) ?? 0))[0];
      if (oldest === undefined) break;
      await this.stop(oldest);
      stopped.push(oldest);
    }
    return stopped;
  }

  get name(): string {
    return userInfo().username;
  }

  list(): Hosted[] {
    return [...this.running.entries()].map(([room, entry]) => this.describe(room, entry));
  }

  sessions(): Promise<SessionInfo[]> {
    return listSessions();
  }

  /** A new session in the folder, or a saved one continued when `resume` names it. */
  async start(folder: string, resume: string | null, share: Share | null = null): Promise<Hosted> {
    if (resume !== null) {
      const known = this.running.get(resume);
      if (known !== undefined && (share === null || known.shared === (share === "relay"))) return this.describe(resume, known);
      if (known !== undefined) await this.stop(resume);
    }
    await this.makeRoom(resume);
    const settings = loadSettings();
    const named = ["--workspace", folder, "--name", this.name, ...(resume === null ? [] : ["--room", resume])];
    const port = await freePort();
    const choice = { share: share ?? settings.share, relayUrl: settings.relayUrl };
    const launch = shareLaunch(choice, [...named, "--port", String(port)], port, lanAddress());
    const handle = await startLocalHost(launch.args);
    try {
      setPresets(await handle.control.catalog());
      const plan = planAgent(settings, loadKeys(), { provider: null, model: null, effort: null });
      if (plan.problem !== null) {
        throw new Error(`${plan.problem}. Set a model up in the terminal client (plural, then F2) first.`);
      }
      if (plan.choice !== null) {
        const applied = await handle.control.configure(toConfig(plan.choice, plan.key));
        if (!applied.ok) throw new Error(`could not use the model: ${applied.error ?? "unknown error"}`);
      }
    } catch (error) {
      await handle.stop();
      throw error;
    }
    const entry: Entry = { handle, folder, note: launch.note, shared: !launch.args.includes("--local") };
    this.running.set(handle.room, entry);
    this.used.set(handle.room, Date.now());
    return this.describe(handle.room, entry);
  }

  /** Switches the agent of a running session, as the terminal's model picker does. */
  async configure(room: string, preset: string, model: string | null): Promise<{ ok: boolean; error?: string }> {
    const entry = this.running.get(room);
    if (entry === undefined) return { ok: false, error: "the session is not running" };
    const settings = loadSettings();
    setPresets(await entry.handle.control.catalog());
    const plan = planAgent({ ...settings, agent: { ...(settings.agentChoices[preset as keyof typeof settings.agentChoices] ?? { preset, model: "", baseUrl: "", contextWindow: "" }), preset: preset as never, ...(model ? { model } : {}) } }, loadKeys(), { provider: null, model: null, effort: null });
    if (plan.problem !== null) return { ok: false, error: plan.problem };
    if (plan.choice === null) return { ok: true };
    const applied = await entry.handle.control.configure(toConfig(plan.choice, plan.key));
    return applied.ok ? { ok: true } : { ok: false, error: applied.error ?? "the host refused it" };
  }

  async stop(room: string): Promise<void> {
    const entry = this.running.get(room);
    if (entry === undefined) return;
    this.running.delete(room);
    this.used.delete(room);
    await entry.handle.stop();
  }

  async stopAll(): Promise<void> {
    await Promise.all([...this.running.keys()].map((room) => this.stop(room)));
  }

  private describe(room: string, entry: Entry): Hosted {
    return { room, folder: entry.folder, hostLink: entry.handle.hostLink, guestLink: entry.handle.guestLink, note: entry.note, shared: entry.shared };
  }
}
