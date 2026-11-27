// Projects and their sessions, laid out like T3 Code's sidebar (https://github.com/pingdotgg/t3code,
// MIT License): a folder per project, its sessions under it, the running ones marked.
import { ChevronRightIcon, FolderIcon, FolderPlusIcon, PlusIcon, SquarePenIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "~/lib/utils";
import { ago, folderName } from "~/platform";
import { LogoMark } from "./LogoMark";
import { Avatar } from "./chat/Timeline";
import { Button } from "./ui/button";
import { TelegramDialog, TelegramMark, useTelegram } from "./TelegramDialog";

export interface Thread {
  room: string;
  title: string;
  updatedAt: string;
  running: boolean;
  starting: boolean;
  people: number;
}

export interface Project {
  folder: string;
  threads: Thread[];
}

interface AppSidebarProps {
  projects: Project[];
  active: string | null;
  name: string;
  mac: boolean;
  onOpenFolder: () => void;
  onNewSession: (folder: string) => void;
  onOpen: (folder: string, room: string) => void;
}

const SHOWN = 6;

export function AppSidebar({ projects, active, name, mac, onOpenFolder, onNewSession, onOpen }: AppSidebarProps) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const telegram = useTelegram();
  const [telegramOpen, setTelegramOpen] = useState(false);
  const telegramLabel =
    telegram === null || telegram.state === "off"
      ? telegram?.hasToken ? "Off" : "Connect"
      : telegram.state === "starting"
        ? "Starting…"
        : telegram.state === "error"
          ? "Problem"
          : telegram.owners.length === 0
            ? "Pair"
            : `@${telegram.bot}`;
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (set: Set<string>, folder: string) => {
    const next = new Set(set);
    if (next.has(folder)) next.delete(folder);
    else next.add(folder);
    return next;
  };

  return (
    <aside data-app-sidebar className="flex h-full w-64 shrink-0 flex-col border-e border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className={cn("drag-region flex h-(--workspace-topbar-height) shrink-0 items-center gap-2 px-3", mac && "ps-20")}>
        <LogoMark className="size-4 text-foreground" />
        <span className="text-sm font-semibold tracking-tight">Plural</span>
        <div className="no-drag ms-auto flex items-center">
          <Button size="icon-sm" variant="ghost" title="Open a project folder" onClick={onOpenFolder}>
            <FolderPlusIcon />
          </Button>
        </div>
      </div>

      <div className="px-2 pb-2">
        <button
          type="button"
          onClick={() => (projects[0] ? onNewSession(projects[0].folder) : onOpenFolder())}
          className="flex h-8 w-full items-center gap-2 rounded-[var(--control-radius)] px-(--sidebar-row-content-inset) text-sm hover:bg-sidebar-row-hover"
        >
          <SquarePenIcon className="size-4 text-(--sidebar-icon-color)" />
          New session
          <kbd className="ms-auto font-sans text-2xs text-sidebar-muted-foreground">⌘N</kbd>
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <p className="px-(--sidebar-row-content-inset) pt-2 pb-1 text-xs font-medium text-sidebar-muted-foreground">Projects</p>
        {projects.length === 0 ? (
          <button type="button" onClick={onOpenFolder} className="mx-1 mt-1 flex w-[calc(100%-0.5rem)] flex-col items-start gap-1 rounded-xl border border-dashed p-3 text-left text-xs text-sidebar-muted-foreground hover:bg-sidebar-row-hover">
            <FolderPlusIcon className="size-4" />
            Open a project folder to start a session there.
          </button>
        ) : null}
        {projects.map((project) => {
          const isCollapsed = collapsed.has(project.folder);
          const showAll = expanded.has(project.folder);
          const threads = showAll ? project.threads : project.threads.slice(0, SHOWN);
          return (
            <div key={project.folder} className="mb-1">
              <div className="group/project flex h-8 items-center rounded-[var(--control-radius)] hover:bg-sidebar-row-hover">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 px-(--sidebar-row-content-inset) text-sm"
                  onClick={() => setCollapsed((set) => toggle(set, project.folder))}
                  title={project.folder}
                >
                  <ChevronRightIcon className={cn("size-3.5 shrink-0 text-(--sidebar-icon-color) transition-transform", !isCollapsed && "rotate-90")} />
                  <FolderIcon className="size-4 shrink-0 text-(--sidebar-icon-color)" />
                  <span className="min-w-0 truncate font-medium">{folderName(project.folder)}</span>
                </button>
                <Button size="icon-xs" variant="ghost" className="me-1 opacity-0 group-hover/project:opacity-100" title="New session here" onClick={() => onNewSession(project.folder)}>
                  <PlusIcon />
                </Button>
              </div>
              {!isCollapsed ? (
                <div className="mt-0.5 flex flex-col gap-px">
                  {threads.map((thread) => (
                    <button
                      key={thread.room}
                      type="button"
                      data-active={active === thread.room || undefined}
                      onClick={() => onOpen(project.folder, thread.room)}
                      className="flex h-8 w-full min-w-0 items-center gap-2 rounded-[var(--control-radius)] ps-9 pe-2 text-left text-sm text-sidebar-foreground/85 hover:bg-sidebar-row-hover data-active:bg-sidebar-row-selected data-active:font-medium data-active:text-sidebar-foreground"
                    >
                      <span className="min-w-0 flex-1 truncate">{thread.title}</span>
                      {thread.starting ? (
                        <span className="size-1.5 shrink-0 animate-status-pulse rounded-full bg-warning" title="Starting" />
                      ) : thread.running ? (
                        <span className="size-1.5 shrink-0 rounded-full bg-success" title="Hosted now" />
                      ) : null}
                      <span className="shrink-0 text-2xs text-sidebar-muted-foreground tabular-nums">{ago(thread.updatedAt)}</span>
                    </button>
                  ))}
                  {project.threads.length > SHOWN ? (
                    <button type="button" onClick={() => setExpanded((set) => toggle(set, project.folder))} className="h-7 ps-9 text-left text-xs text-sidebar-muted-foreground hover:text-sidebar-foreground">
                      {showAll ? "Show less" : `Show ${project.threads.length - SHOWN} more`}
                    </button>
                  ) : null}
                  {project.threads.length === 0 ? <p className="h-7 ps-9 text-xs leading-7 text-sidebar-muted-foreground">No sessions yet</p> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="shrink-0 px-2 pb-2">
        <p className="px-(--sidebar-row-content-inset) pb-1 text-xs font-medium text-sidebar-muted-foreground">Connectors</p>
        <button
          type="button"
          onClick={() => setTelegramOpen(true)}
          className="flex h-8 w-full items-center gap-2 rounded-[var(--control-radius)] px-(--sidebar-row-content-inset) text-sm hover:bg-sidebar-row-hover"
        >
          <TelegramMark className="size-4" />
          Telegram
          <span className="ms-auto flex min-w-0 items-center gap-1.5 text-2xs text-sidebar-muted-foreground">
            <span className="truncate">{telegramLabel}</span>
            <span
              className={cn(
                "size-1.5 shrink-0 rounded-full",
                telegram?.state === "on" && telegram.owners.length > 0 ? "bg-success" : telegram?.state === "on" || telegram?.state === "starting" ? "bg-warning" : telegram?.state === "error" ? "bg-destructive" : "bg-muted-foreground/40",
              )}
            />
          </span>
        </button>
      </div>
      <TelegramDialog open={telegramOpen} onOpenChange={setTelegramOpen} status={telegram} />

      <div className="flex h-12 shrink-0 items-center gap-2 border-t border-sidebar-border px-3 text-sm">
        <Avatar name={name || "?"} />
        <span className="min-w-0 truncate">{name}</span>
      </div>
    </aside>
  );
}
