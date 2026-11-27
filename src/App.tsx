import { AlertTriangleIcon, FolderPlusIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppSidebar, type Project } from "./components/AppSidebar";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LogoMark } from "./components/LogoMark";
import { SessionView } from "./components/SessionView";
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
  const start = async (folder: string, resume: string | null, share: "relay" | "local" = "relay") => {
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

  return (
    <div className="flex h-full">
      <AppSidebar
        projects={projects}
        active={active}
        name={me?.name ?? ""}
        mac={me?.platform === "darwin"}
        onOpenFolder={() => void openFolder()}
        onNewSession={(folder) => void start(folder, null)}
        onOpen={open}
      />
      <main className="relative flex min-w-0 flex-1 flex-col bg-background">
        {problem !== null ? (
          <div className="mx-auto mt-3 flex w-full max-w-(--chat-content-max-width) items-start gap-2 rounded-xl border border-destructive/30 bg-error-surface px-3 py-2 text-sm text-destructive-foreground">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 flex-1 whitespace-pre-wrap">{problem}</span>
            <button type="button" className="text-xs underline" onClick={() => setProblem(null)}>
              Dismiss
            </button>
          </div>
        ) : null}
        {starting !== null && current === null ? (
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
          <Welcome onOpenFolder={() => void openFolder()} />
        )}
      </main>
    </div>
  );
}

function Welcome({ onOpenFolder }: { onOpenFolder: () => void }) {
  return (
    <div className="drag-region flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <LogoMark className="size-12 text-foreground" />
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Plural</h1>
        <p className="max-w-sm text-sm text-muted-foreground">One coding agent, shared by your team. Pick a session on the left, or open a project folder to start one.</p>
      </div>
      <Button className="no-drag" onClick={onOpenFolder}>
        <FolderPlusIcon />
        Open a project folder
      </Button>
    </div>
  );
}
