// Sessions this app hosts: each one is a `plural-host host` process in a project folder, started
// and configured the way the terminal client does it, so both share the saved model and keys.
import { userInfo } from "node:os";
import { planAgent } from "../../tui/src/agent";
import { loadKeys } from "../../tui/src/credentials";
import { freePort, startLocalHost, type HostHandle } from "../../tui/src/host-process";
import { setPresets, toConfig } from "../../tui/src/presets";
import { listSessions, type SessionInfo } from "../../tui/src/sessions";
import { loadSettings } from "../../tui/src/settings";
import { lanAddress, shareLaunch } from "../../tui/src/share";

export interface Hosted {
  room: string;
  folder: string;
  hostLink: string;
  guestLink: string;
  note: string | null;
}

export class Hosts {
  private readonly running = new Map<string, { handle: HostHandle; folder: string; note: string | null }>();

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
  async start(folder: string, resume: string | null): Promise<Hosted> {
    if (resume !== null) {
      const known = this.running.get(resume);
      if (known !== undefined) return this.describe(resume, known);
    }
    const settings = loadSettings();
    const named = ["--workspace", folder, "--name", this.name, ...(resume === null ? [] : ["--room", resume])];
    const port = await freePort();
    const launch = shareLaunch(settings, [...named, "--port", String(port)], port, lanAddress());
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
    const entry = { handle, folder, note: launch.note };
    this.running.set(handle.room, entry);
    return this.describe(handle.room, entry);
  }

  async stop(room: string): Promise<void> {
    const entry = this.running.get(room);
    if (entry === undefined) return;
    this.running.delete(room);
    await entry.handle.stop();
  }

  async stopAll(): Promise<void> {
    await Promise.all([...this.running.keys()].map((room) => this.stop(room)));
  }

  private describe(room: string, entry: { handle: HostHandle; folder: string; note: string | null }): Hosted {
    return { room, folder: entry.folder, hostLink: entry.handle.hostLink, guestLink: entry.handle.guestLink, note: entry.note };
  }
}
