// Projects and their sessions, laid out like T3 Code's sidebar (https://github.com/pingdotgg/t3code,
// MIT License): a folder per project, its sessions under it, the running ones marked.
import { usePreferences } from "~/state/preferences";
import { t } from "~/i18n";
import { LayoutGridIcon, ChevronRightIcon, DoorOpenIcon, EllipsisIcon, LinkIcon, FolderIcon, PowerIcon, Trash2Icon, FolderPlusIcon, PanelLeftCloseIcon, PlusIcon, SendIcon, Settings2Icon, SquarePenIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "~/lib/utils";
import { ago, folderName } from "~/platform";
import { LogoMark } from "./LogoMark";
import { MyAvatar } from "./MyAvatar";
import { Button } from "./ui/button";
import { ResizeHandle } from "./ResizeHandle";
import { Menu, MenuItem, MenuPopup, MenuTrigger } from "./ui/menu";
import { TelegramMark } from "./TelegramDialog";
import { TeamSwitch } from "./TeamSwitch";
import { Avatar } from "./chat/Timeline";
import type { Account, TelegramStatus } from "~/platform";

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
  account: Account | null;
  telegram: TelegramStatus | null;
  onSettings: (section?: "account" | "connectors" | "sharing") => void;
  width: number;
  onWidth: (width: number) => void;
  onCollapse: () => void;
  onOpenFolder: () => void;
  onNewSession: (folder: string) => void;
  onOpen: (folder: string, room: string) => void;
  onStop: (room: string) => void;
  onDelete: (room: string) => void;
  /** Sessions this person joined on someone else's computer. */
  joined: { room: string; host: string | null; seenAt: number }[];
  onJoin: () => void;
  onOpenJoined: (room: string) => void;
  onLeave: (room: string) => void;
  /** Mission control: whether it is open, and how many things wait for this person. */
  mission?: { open: boolean; waiting: number; onToggle: () => void };
}


export function AppSidebar({ projects, active, name, mac, account, telegram, onSettings, width, onWidth, onCollapse, onOpenFolder, onNewSession, onOpen, onStop, onDelete, joined, onJoin, onOpenJoined, onLeave, mission }: AppSidebarProps) {
  const prefs = usePreferences();
  const SHOWN = prefs.perProject;
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const toggle = (set: Set<string>, folder: string) => {
    const next = new Set(set);
    if (next.has(folder)) next.delete(folder);
    else next.add(folder);
    return next;
  };

  return (
    <aside data-app-sidebar className="relative flex h-full shrink-0 flex-col bg-sidebar text-sidebar-foreground" style={{ width }}>
      <ResizeHandle side="left" width={width} onWidth={onWidth} />
      <div className={cn("drag-region flex h-(--workspace-topbar-height) shrink-0 items-center gap-2 px-3", mac && "ps-20")}>
        <LogoMark className="size-4 text-foreground" />
        <span className="text-sm font-semibold tracking-tight">Plural</span>
        <div className="no-drag ms-auto flex items-center">
          <Button size="icon-sm" variant="ghost" title="Open a project folder" onClick={onOpenFolder}>
            <FolderPlusIcon />
          </Button>
          <Button size="icon-sm" variant="ghost" title="Hide the sidebar (⌘B)" onClick={onCollapse}>
            <PanelLeftCloseIcon />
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
          {t("New session")}
          <kbd className="ms-auto font-sans text-2xs text-sidebar-muted-foreground">⌘N</kbd>
        </button>
        <button
          type="button"
          onClick={onJoin}
          className="flex h-8 w-full items-center gap-2 rounded-[var(--control-radius)] px-(--sidebar-row-content-inset) text-sm hover:bg-sidebar-row-hover"
        >
          <LinkIcon className="size-4 text-(--sidebar-icon-color)" />
          {t("Join a session")}
          <kbd className="ms-auto font-sans text-2xs text-sidebar-muted-foreground">⌘J</kbd>
        </button>
        {mission ? (
          <button
            type="button"
            onClick={mission.onToggle}
            data-active={mission.open || undefined}
            className="group/mission flex h-8 w-full items-center gap-2 rounded-[var(--control-radius)] px-(--sidebar-row-content-inset) text-sm hover:bg-sidebar-row-hover data-active:bg-sidebar-row-selected data-active:font-medium"
          >
            <LayoutGridIcon className="size-4 text-(--sidebar-icon-color)" />
            {t("Mission control")}
            {mission.waiting > 0 ? (
              <span className="ms-auto flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-warning px-1 text-2xs font-semibold text-black tabular-nums" aria-label={t("{count} waiting for you", { count: String(mission.waiting) })}>
                {mission.waiting}
              </span>
            ) : (
              <kbd className="ms-auto font-sans text-2xs text-sidebar-muted-foreground">⌘⇧M</kbd>
            )}
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {joined.length > 0 ? (
          <>
            <p className="px-(--sidebar-row-content-inset) pt-2 pb-1 text-xs font-medium text-sidebar-muted-foreground">{t("Joined")}</p>
            <div className="mb-2 flex flex-col gap-px">
              {joined.map((item) => (
                <div key={item.room} className="group/row relative">
                  <button
                    type="button"
                    data-active={active === item.room || undefined}
                    onClick={() => onOpenJoined(item.room)}
                    title={item.host ? `Hosted by ${item.host}` : item.room}
                    className="flex h-8 w-full min-w-0 items-center gap-2 rounded-[var(--control-radius)] px-(--sidebar-row-content-inset) text-left text-sm text-sidebar-foreground/85 hover:bg-sidebar-row-hover data-active:bg-sidebar-row-selected data-active:font-medium data-active:text-sidebar-foreground"
                  >
                    <Avatar name={item.host ?? item.room} className="size-4" />
                    <span className="min-w-0 flex-1 truncate">{item.host ? `${item.host}'s session` : "Joined session"}</span>
                    <span className="shrink-0 text-2xs text-sidebar-muted-foreground tabular-nums group-hover/row:opacity-0">{ago(new Date(item.seenAt).toISOString())}</span>
                  </button>
                  <Menu>
                    <MenuTrigger render={<Button size="icon-xs" variant="ghost" className="absolute end-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/row:opacity-100 data-popup-open:opacity-100" />} aria-label="Joined session actions">
                      <EllipsisIcon />
                    </MenuTrigger>
                    <MenuPopup align="end" className="min-w-48">
                      <MenuItem variant="destructive" onClick={() => onLeave(item.room)}>
                        <DoorOpenIcon /> {t("Leave and forget")}
                      </MenuItem>
                    </MenuPopup>
                  </Menu>
                </div>
              ))}
            </div>
          </>
        ) : null}
        <p className="px-(--sidebar-row-content-inset) pt-2 pb-1 text-xs font-medium text-sidebar-muted-foreground">{t("Projects")}</p>
        {projects.length === 0 ? (
          <button type="button" onClick={onOpenFolder} className="mx-1 mt-1 flex w-[calc(100%-0.5rem)] flex-col items-start gap-1 rounded-xl border border-dashed p-3 text-left text-xs text-sidebar-muted-foreground hover:bg-sidebar-row-hover">
            <FolderPlusIcon className="size-4" />
            {t("Open a project folder to start a session there.")}
          </button>
        ) : null}
        {projects.map((project) => {
          const isCollapsed = prefs.foldProjects !== collapsed.has(project.folder);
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
                    <div key={thread.room} className="group/row relative">
                      <button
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
                        <span className="shrink-0 text-2xs text-sidebar-muted-foreground tabular-nums group-hover/row:opacity-0">{ago(thread.updatedAt)}</span>
                      </button>
                      <Menu>
                        <MenuTrigger render={<Button size="icon-xs" variant="ghost" className="absolute end-1 top-1/2 -translate-y-1/2 opacity-0 group-hover/row:opacity-100 data-popup-open:opacity-100" />} aria-label="Session actions">
                          <EllipsisIcon />
                        </MenuTrigger>
                        <MenuPopup align="end" className="min-w-52">
                          {thread.running ? (
                            <MenuItem onClick={() => onStop(thread.room)}>
                              <PowerIcon /> {t("Stop hosting")}
                            </MenuItem>
                          ) : null}
                          <MenuItem variant="destructive" onClick={() => onDelete(thread.room)}>
                            <Trash2Icon /> {t("Delete for everyone…")}
                          </MenuItem>
                        </MenuPopup>
                      </Menu>
                    </div>
                  ))}
                  {project.threads.length > SHOWN ? (
                    <button type="button" onClick={() => setExpanded((set) => toggle(set, project.folder))} className="h-7 ps-9 text-left text-xs text-sidebar-muted-foreground hover:text-sidebar-foreground">
                      {showAll ? t("Show less") : t("Show {count} more", { count: project.threads.length - SHOWN })}
                    </button>
                  ) : null}
                  {project.threads.length === 0 ? <p className="h-7 ps-9 text-xs leading-7 text-sidebar-muted-foreground">{t("No sessions yet")}</p> : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>


      <TeamSwitch onSetUp={() => onSettings("sharing")} />
      <div className="flex shrink-0 items-center gap-1 border-t border-sidebar-border p-2">
        <button
          type="button"
          onClick={() => onSettings("account")}
          className="flex h-10 min-w-0 flex-1 items-center gap-2.5 rounded-[var(--control-radius)] px-2 text-left hover:bg-sidebar-row-hover"
        >
          <MyAvatar seed={account?.email ?? name ?? "?"} className="size-6" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm leading-tight">{account?.linked ? (account.email ?? name) : name}</span>
            <span className="block truncate text-2xs leading-tight text-sidebar-muted-foreground">{account?.linked ? t("Plural account") : t("Sign in")}</span>
          </span>
        </button>
        <Button size="icon-sm" variant="ghost" title={`Telegram: ${telegram?.state === "on" ? `@${telegram.bot}` : "not connected"}`} onClick={() => onSettings("connectors")} className="relative">
          {telegram?.state === "on" ? <TelegramMark className="size-4" /> : <SendIcon className="text-(--sidebar-icon-color)" />}
          {telegram?.state === "on" ? <span className="absolute end-1 top-1 size-1.5 rounded-full bg-success ring-2 ring-sidebar" /> : null}
        </Button>
        <Button size="icon-sm" variant="ghost" title="Settings" onClick={() => onSettings()}>
          <Settings2Icon />
        </Button>
      </div>
    </aside>
  );
}
