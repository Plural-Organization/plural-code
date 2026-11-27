import { AlertTriangleIcon, BotIcon, FolderPlusIcon, SettingsIcon, UsersIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppSidebar, type Project } from "./components/AppSidebar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LogoMark } from "./components/LogoMark";
import { SessionView } from "./components/SessionView";
import { ProviderLogo } from "./components/ProviderLogo";
import { Onboarding } from "./components/setup/Onboarding";
import { Settings } from "./components/setup/Settings";
import { useTelegram } from "./components/TelegramDialog";
import { markOnboarded, onboarded, useSetup } from "./state/setup";
import { shareDefault } from "./state/share";
import { Button } from "./components/ui/button";
import { Spinner } from "./components/ui/spinner";
import { desktop, reason, type Hosted, type SavedSession } from "./platform";

const FOLDERS_KEY = "plural.desktop.folders";

function savedFolders(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(FOLDERS_KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function rememberFolder(folder: string): void {
  try {
    localStorage.setItem(FOLDERS_KEY, JSON.stringify([folder, ...savedFolders().filter((item) => item !== folder)].slice(0, 30)));
  } catch {
    // The list of folders is a convenience; the saved sessions still name theirs.
  }
}

export function App() {
  const [me, setMe] = useState<{ name: string; platform: string } | null>(null);
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [hosted, setHosted] = useState<Hosted[]>([]);
  const [folders, setFolders] = useState<string[]>(savedFolders);
  const [active, setActive] = useState<string | null>(null);
  const [starting, setStarting] = useState<{ folder: string; room: string | null } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const setup = useSetup();
  const telegram = useTelegram();
  const [touring, setTouring] = useState(() => !onboarded());
  const [settings, setSettings] = useState<null | "account" | "connectors" | "ai">(null);

  const refresh = useCallback(async () => {
    const api = desktop();
    const [list, running] = await Promise.all([api.sessions().catch(() => [] as SavedSession[]), api.hosted()]);
    setSessions(list);
    setHosted(running);
  }, []);

  useEffect(() => {
    void desktop().whoami().then(setMe);
    void refresh();
    const timer = setInterval(() => void refresh(), 15_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const projects = useMemo<Project[]>(() => {
    const byFolder = new Map<string, Project>();
    const project = (folder: string) => {
      let found = byFolder.get(folder);
      if (found === undefined) {
        found = { folder, threads: [] };
        byFolder.set(folder, found);
      }
      return found;
    };
    folders.forEach(project);
    const running = new Set(hosted.map((entry) => entry.room));
    for (const session of sessions) {
      if (session.workspace === null) continue;
      project(session.workspace).threads.push({
        room: session.room,
        title: session.title || "Untitled session",
        updatedAt: session.updated_at,
        running: running.has(session.room),
        starting: starting?.room === session.room,
        people: session.people,
      });
    }
    for (const entry of hosted) {
      const list = project(entry.folder).threads;
      if (!list.some((thread) => thread.room === entry.room)) {
        list.unshift({ room: entry.room, title: "New session", updatedAt: new Date().toISOString(), running: true, starting: false, people: 1 });
      }
    }
    const latest = (item: Project) => item.threads.reduce((max, thread) => (thread.updatedAt > max ? thread.updatedAt : max), "");
    return [...byFolder.values()].sort((a, b) => latest(b).localeCompare(latest(a)));
  }, [folders, sessions, hosted, starting]);

  // The app is for working together, so its sessions go through the relay unless told otherwise.
  const start = async (folder: string, resume: string | null, share: "relay" | "local" = shareDefault()) => {
    setSettings(null);
    setProblem(null);
    setStarting({ folder, room: resume });
    try {
      const entry = await desktop().start(folder, resume, share);
      setHosted((current) => [...current.filter((item) => item.room !== entry.room), entry]);
      setActive(entry.room);
      rememberFolder(folder);
      setFolders(savedFolders());
      void refresh();
    } catch (error) {
      setProblem(reason(error));
    } finally {
      setStarting(null);
    }
  };

  const openFolder = async () => {
    const picked = await desktop().pickFolder();
    if (picked === null) return;
    rememberFolder(picked.folder);
    setFolders(savedFolders());
    await start(picked.folder, null);
  };

  const open = (folder: string, room: string) => {
    setSettings(null);
    if (hosted.some((entry) => entry.room === room)) {
      setActive(room);
      return;
    }
    void start(folder, room);
  };

  const stop = async (room: string) => {
    await desktop().stop(room);
    setHosted((current) => current.filter((item) => item.room !== room));
    setActive(null);
    void refresh();
  };

  useEffect(
    () =>
      desktop().onMenu((action) => {
        if (action === "new-session") {
          const folder = projects[0]?.folder;
          if (folder) void start(folder, null);
          else void openFolder();
        }
      }),
    [projects],
  );

  const current = hosted.find((entry) => entry.room === active) ?? null;
  const title = sessions.find((entry) => entry.room === active)?.title || "New session";

  // Without the engine nothing runs, so its step shows until it is there, tour or not.
  const needsEngine = !setup.loading && setup.engine !== null && !setup.engine.installed;
  if (touring || needsEngine) {
    return (
      <div className="h-full bg-background">
        <Onboarding
          setup={setup}
          telegram={telegram}
          onFinish={() => {
            markOnboarded(true);
            setTouring(false);
          }}
          onOpenFolder={() => void openFolder()}
        />
      </div>
    );
  }

  const agent = setup.catalog?.presets.find((preset) => preset.id === setup.catalog?.current.preset) ?? null;

  return (
    <div className="flex h-full bg-sidebar">
      <AppSidebar
        projects={projects}
        active={settings === null ? active : null}
        name={me?.name ?? ""}
        mac={me?.platform === "darwin"}
        account={setup.account}
        telegram={telegram}
        onSettings={(section) => setSettings(section ?? "account")}
        onOpenFolder={() => void openFolder()}
        onNewSession={(folder) => void start(folder, null)}
        onOpen={open}
      />
      <main className="relative my-2 me-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-background shadow-sm/5 surface-grain">
        {problem !== null ? (
          <div className="mx-auto mt-3 flex w-full max-w-(--chat-content-max-width) items-start gap-2 rounded-xl border border-destructive/30 bg-error-surface px-3 py-2 text-sm text-destructive-foreground">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 flex-1 whitespace-pre-wrap">{problem}</span>
            <button type="button" className="text-xs underline" onClick={() => setProblem(null)}>
              Dismiss
            </button>
          </div>
        ) : null}
        {settings !== null ? (
          <Settings
            setup={setup}
            telegram={telegram}
            initial={settings}
            onClose={() => setSettings(null)}
            onRunSetup={() => {
              markOnboarded(false);
              setSettings(null);
              setTouring(true);
            }}
          />
        ) : starting !== null && current === null ? (
          <div className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground">
            <Spinner size="sm" /> Starting the session…
          </div>
        ) : current !== null ? (
          <ErrorBoundary key={current.room}>
            <SessionView
              hosted={current}
              title={title}
              name={me?.name ?? "host"}
              onStop={() => void stop(current.room)}
              onShare={() => void start(current.folder, current.room, "relay")}
              onClosed={(text) => {
                setProblem(text);
                setActive(null);
              }}
            />
          </ErrorBoundary>
        ) : (
          <Welcome
            agent={agent === null ? null : { id: agent.id, label: agent.label, ready: agent.readiness.state === "ready" }}
            onOpenFolder={() => void openFolder()}
            onSettings={(section) => setSettings(section)}
          />
        )}
      </main>
    </div>
  );
}

function Welcome({ agent, onOpenFolder, onSettings }: { agent: { id: string; label: string; ready: boolean } | null; onOpenFolder: () => void; onSettings: (section: "ai" | "connectors" | "account") => void }) {
  return (
    <div className="drag-region relative flex h-full flex-col items-center justify-center gap-8 overflow-hidden px-6 text-center">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_srgb,var(--primary)_18%,transparent),transparent)]" />
      <div className="relative flex flex-col items-center gap-4">
        <LogoMark className="size-14 text-foreground" />
        <div className="space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight">What are we building?</h1>
          <p className="max-w-md text-sm text-muted-foreground">Open a project and start a session. Your team joins it with one link; you approve what the agent does.</p>
        </div>
        <Button size="lg" className="no-drag h-11 rounded-xl px-6" onClick={onOpenFolder}>
          <FolderPlusIcon /> Open a project folder
        </Button>
      </div>
      <div className="no-drag relative grid w-full max-w-2xl grid-cols-3 gap-3">
        <Tile
          icon={agent ? <ProviderLogo id={agent.id} label={agent.label} size={28} /> : <BotIcon className="size-5" />}
          title={agent ? agent.label : "Pick an AI"}
          note={agent ? (agent.ready ? "The agent for new sessions" : "Needs setting up") : "Claude Code, Codex, API keys…"}
          onClick={() => onSettings("ai")}
        />
        <Tile icon={<UsersIcon className="size-5" />} title="Work together" note="Invite from a session's header" onClick={onOpenFolder} />
        <Tile icon={<SettingsIcon className="size-5" />} title="Connectors" note="Prompt sessions from Telegram" onClick={() => onSettings("connectors")} />
      </div>
    </div>
  );
}

function Tile({ icon, title, note, onClick }: { icon: React.ReactNode; title: string; note: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-4 text-left transition hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md">
      <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-foreground">{icon}</span>
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted-foreground">{note}</span>
      </span>
    </button>
  );
}
