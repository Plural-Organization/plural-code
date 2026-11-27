// Settings as T3 Code lays them out: a sheet over the app with search, grouped sections on the
// left, and cards of rows on the right, each row a title, a sentence, and its control.
import { ListBox, Select, Switch, type Key } from "@heroui/react";
import { BotIcon, CableIcon, DownloadIcon, GlobeIcon, InfoIcon, LogInIcon, MessageSquareIcon, MonitorIcon, PaletteIcon, RotateCcwIcon, SearchIcon, ShieldCheckIcon, SlidersHorizontalIcon, SunIcon, UserIcon, WrenchIcon, XIcon } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DEFAULT_APPEARANCE, setAppearance } from "~/state/appearance";
import { DEFAULTS, setPreferences, usePreferences } from "~/state/preferences";
import { MyAvatar } from "../MyAvatar";
import { Kbd } from "../ui/kbd";
import { cn } from "~/lib/utils";
import type { Setup } from "~/state/setup";
import { desktop, type TelegramStatus } from "~/platform";
import { AppearanceSettings } from "./AppearanceSettings";
import { useShareDefault } from "~/state/share";
import { ProviderLogo } from "../ProviderLogo";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";
import { AccountCard } from "./AccountCard";
import { AvatarPicker } from "./AvatarPicker";
import { AgentPicker } from "./AgentPicker";
import { Connectors } from "./Connectors";

export type Section = "general" | "appearance" | "chat" | "ai" | "apps" | "connectors" | "sharing" | "account" | "about";

interface Entry {
  id: Section;
  label: string;
  icon: typeof UserIcon;
  /** Words people may search for that live in this section. */
  words: string;
}

const GROUPS: { title: string | null; items: Entry[] }[] = [
  {
    title: null,
    items: [
      { id: "general", label: "General", icon: SlidersHorizontalIcon, words: "notifications alerts sidebar projects confirmations delete" },
      { id: "appearance", label: "Appearance", icon: PaletteIcon, words: "theme dark light accent colour color wallpaper halftone background" },
      { id: "chat", label: "Chat", icon: MessageSquareIcon, words: "send enter composer crew tools steps timeline" },
    ],
  },
  {
    title: "Agents",
    items: [
      { id: "ai", label: "AI provider", icon: BotIcon, words: "model claude codex gemini openai anthropic api key ollama" },
      { id: "apps", label: "Agent apps", icon: WrenchIcon, words: "install sign in claude code codex cli" },
    ],
  },
  {
    title: "Connections",
    items: [
      { id: "connectors", label: "Connectors", icon: CableIcon, words: "telegram slack discord bridge" },
      { id: "sharing", label: "Sharing & access", icon: ShieldCheckIcon, words: "relay invite local internet share" },
    ],
  },
  {
    title: null,
    items: [
      { id: "account", label: "Account", icon: UserIcon, words: "sign in google email avatar photo orb profile" },
      { id: "about", label: "About", icon: InfoIcon, words: "version engine setup tour licence" },
    ],
  },
];
const ALL = GROUPS.flatMap((group) => group.items);

/** Settings as T3 Code shows them: a sheet over the app, sections on the left, cards of rows on the right. */
export function Settings({ setup, telegram, initial = "general", onClose, onRunSetup }: { setup: Setup; telegram: TelegramStatus | null; initial?: Section; onClose: () => void; onRunSetup: () => void }) {
  const [section, setSection] = useState<Section>(initial);
  const [query, setQuery] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const current = ALL.find((item) => item.id === section)!;
  const needle = query.trim().toLowerCase();
  const matches = (item: Entry) => needle === "" || `${item.label} ${item.words}`.toLowerCase().includes(needle);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(event.target.tagName));
      if (event.key === "Escape" && !event.defaultPrevented) {
        if (typing && query !== "") setQuery("");
        else onClose();
      }
      if (event.key === "/" && !typing) {
        event.preventDefault();
        search.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, query]);

  const restore = section === "general" || section === "chat" || section === "appearance";

  return createPortal(
    <div className="settings-sheet fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
      <div className="settings-scrim absolute inset-0 bg-black/55 backdrop-blur-[3px]" onClick={onClose} />
      <div role="dialog" aria-modal aria-label="Settings" className="settings-panel @container relative flex h-full max-h-[52rem] w-full max-w-[74rem] overflow-hidden rounded-2xl border bg-background shadow-[0_40px_120px_-30px_rgb(0_0_0/70%)]">
        <nav className="flex w-14 shrink-0 flex-col border-e bg-sidebar @3xl:w-60">
          <div className="p-2 @3xl:p-3">
            <label className="hidden h-9 items-center gap-2 rounded-lg bg-foreground/[0.04] px-2.5 ring-1 ring-foreground/8 focus-within:ring-2 focus-within:ring-primary/60 @3xl:flex">
              <SearchIcon className="size-4 shrink-0 text-muted-foreground" />
              <input
                ref={search}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    const first = ALL.find(matches);
                    if (first) setSection(first.id);
                  }
                }}
                placeholder="Search"
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
              <Kbd className="h-5 min-w-5 justify-center">/</Kbd>
            </label>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-1.5 pb-2 @3xl:px-2">
            {GROUPS.map((group, index) => {
              const items = group.items.filter(matches);
              if (items.length === 0) return null;
              return (
                <div key={index} className={cn("flex flex-col gap-0.5", index > 0 && "mt-3", index === GROUPS.length - 1 && "@3xl:mt-auto @3xl:pt-3")}>
                  {group.title ? <p className="hidden px-2.5 pb-1 text-xs text-muted-foreground @3xl:block">{group.title}</p> : null}
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSection(item.id)}
                      title={item.label}
                      aria-current={section === item.id ? "page" : undefined}
                      className={cn(
                        "flex h-9 items-center justify-center gap-2.5 rounded-lg text-sm transition-colors duration-150 @3xl:justify-start @3xl:px-2.5",
                        section === item.id ? "bg-foreground/[0.07] text-foreground" : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground",
                      )}
                    >
                      <item.icon className="size-4 shrink-0" strokeWidth={1.75} />
                      <span className="hidden truncate @3xl:inline">{item.label}</span>
                    </button>
                  ))}
                </div>
              );
            })}
            {needle !== "" && !ALL.some(matches) ? <p className="hidden px-2.5 py-2 text-xs text-muted-foreground @3xl:block">Nothing matches “{query}”.</p> : null}
          </div>
          <button type="button" onClick={() => setSection("account")} className="flex items-center gap-2.5 border-t p-3 text-left hover:bg-foreground/[0.03]" title="Account">
            <MyAvatar seed={setup.account?.email ?? "you"} className="size-7" />
            <span className="hidden min-w-0 flex-1 @3xl:block">
              <span className="block truncate text-xs font-medium">{setup.account?.email ?? "Not signed in"}</span>
              <span className="block truncate text-3xs text-muted-foreground">{setup.account ? "Plural account" : "Sign in to share sessions"}</span>
            </span>
          </button>
        </nav>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-2 border-b px-5">
            <p className="flex min-w-0 flex-1 items-center gap-2 truncate text-sm">
              <span className="text-muted-foreground">Settings</span>
              <span className="text-muted-foreground/60">/</span>
              <span className="truncate font-medium">{current.label}</span>
            </p>
            {restore ? (
              <Button
                size="sm"
                variant="ghost"
                className="text-muted-foreground"
                onClick={() => {
                  if (section === "appearance") setAppearance(DEFAULT_APPEARANCE);
                  else if (section === "general") setPreferences({ notify: DEFAULTS.notify, perProject: DEFAULTS.perProject, foldProjects: DEFAULTS.foldProjects, confirmDelete: DEFAULTS.confirmDelete });
                  else setPreferences({ send: DEFAULTS.send, crewStrip: DEFAULTS.crewStrip, showTools: DEFAULTS.showTools });
                }}
              >
                <RotateCcwIcon /> <span className="hidden sm:inline">Restore defaults</span>
              </Button>
            ) : null}
            <Button size="icon-sm" variant="ghost" onClick={onClose} title="Close (Esc)">
              <XIcon />
            </Button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div key={section} className={cn("settings-page mx-auto flex w-full min-w-0 flex-col gap-8 px-5 py-7 @3xl:px-10", section === "ai" ? "max-w-5xl" : "max-w-3xl")}>
              {section === "general" ? <General /> : null}
              {section === "chat" ? <Chat /> : null}
              {section === "account" ? (
                <>
                  <AccountCard account={setup.account} onChanged={setup.refresh} />
                  <AvatarPicker seed={setup.account?.email ?? "you"} />
                </>
              ) : null}
              {section === "ai" ? (setup.catalog ? <AgentPicker catalog={setup.catalog} onChanged={setup.refreshCatalog} /> : <p className="text-sm text-muted-foreground">{setup.catalogError ?? "Loading…"}</p>) : null}
              {section === "apps" ? <AgentApps setup={setup} /> : null}
              {section === "connectors" ? <Connectors telegram={telegram} /> : null}
              {section === "sharing" ? <Sharing /> : null}
              {section === "appearance" ? <AppearanceSettings /> : null}
              {section === "about" ? <About setup={setup} onRunSetup={onRunSetup} /> : null}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** A titled card of setting rows, as T3 Code groups them. */
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="px-1 text-[15px] font-semibold tracking-tight">{title}</h2>
      <div className="hero flex flex-col divide-y divide-foreground/[0.07] overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/[0.08] shadow-[inset_0_1px_0_rgb(255_255_255/4%)]">{children}</div>
    </section>
  );
}

function Row({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 max-w-[38rem] text-xs leading-relaxed text-muted-foreground">{note}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label: string }) {
  return (
    <Switch isSelected={on} onChange={onChange}>
      <Switch.Content aria-label={label}>
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
      </Switch.Content>
    </Switch>
  );
}

function Pick<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string }) {
  return (
    <Select aria-label={label} className="w-48" value={String(value)} onChange={(key) => onChange(options.find((option) => String(option.value) === String(key as Key))!.value)}>
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {options.map((option) => (
            <ListBox.Item key={String(option.value)} id={String(option.value)} textValue={option.label}>
              {option.label}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

function General() {
  const prefs = usePreferences();
  return (
    <>
      <Group title="Notifications">
        <Row title="Session notifications" note="A system alert when the agent finishes a run or waits for your approval. Applies to this computer while Plural is open.">
          <Pick
            label="Session notifications"
            value={prefs.notify}
            onChange={(notify) => {
              setPreferences({ notify });
              if (notify !== "off" && typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
            }}
            options={[
              { value: "off", label: "Off" },
              { value: "background", label: "When in background" },
              { value: "always", label: "Always" },
            ]}
          />
        </Row>
      </Group>
      <Group title="Sidebar">
        <Row title="Sessions per project" note="How many sessions show under each project before “Show more”.">
          <Pick
            label="Sessions per project"
            value={prefs.perProject}
            onChange={(perProject) => setPreferences({ perProject })}
            options={[
              { value: 3, label: "3" },
              { value: 6, label: "6" },
              { value: 10, label: "10" },
              { value: 1000, label: "All of them" },
            ]}
          />
        </Row>
        <Row title="Fold projects" note="Start with every project folded, so the sidebar shows only folder names.">
          <Toggle label="Fold projects" on={prefs.foldProjects} onChange={(foldProjects) => setPreferences({ foldProjects })} />
        </Row>
      </Group>
      <Group title="Confirmations">
        <Row title="Delete confirmation" note="Ask before deleting a session for everyone. Deleting ends it for the people in it and removes its history from this computer.">
          <Toggle label="Delete confirmation" on={prefs.confirmDelete} onChange={(confirmDelete) => setPreferences({ confirmDelete })} />
        </Row>
      </Group>
    </>
  );
}

function Chat() {
  const prefs = usePreferences();
  return (
    <>
      <Group title="Composer">
        <Row title="Send with" note="The key that sends a message. Shift+Enter always adds a new line.">
          <Pick
            label="Send with"
            value={prefs.send}
            onChange={(send) => setPreferences({ send })}
            options={[
              { value: "enter", label: "Enter" },
              { value: "mod-enter", label: "⌘ Enter" },
            ]}
          />
        </Row>
      </Group>
      <Group title="Timeline">
        <Row title="Agent steps" note="Show the tools the agent used, the files it read and the commands it ran between its replies.">
          <Toggle label="Agent steps" on={prefs.showTools} onChange={(showTools) => setPreferences({ showTools })} />
        </Row>
        <Row title="Crew above the composer" note="While sub-agents work, show them as little figures above the message box.">
          <Toggle label="Crew above the composer" on={prefs.crewStrip} onChange={(crewStrip) => setPreferences({ crewStrip })} />
        </Row>
      </Group>
    </>
  );
}

function AgentApps({ setup }: { setup: Setup }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const tools = setup.catalog?.tools ?? [];
  const presetOf = (tool: string) => setup.catalog?.presets.find((preset) => preset.tool === tool);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">Command line agents Plural can drive. Install one, sign in with its account, then pick it under AI provider.</p>
      <div className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">
        {tools.map((tool) => {
          const preset = presetOf(tool.id);
          return (
            <div key={tool.id} className="flex items-center gap-3 p-3">
              <ProviderLogo id={preset?.id ?? tool.id} label={tool.label} size={36} />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-medium">
                  {tool.label} {tool.installed ? <Badge variant="success" size="sm">Installed</Badge> : <Badge variant="outline" size="sm">Not installed</Badge>}
                </p>
                <p className="truncate font-mono text-2xs text-muted-foreground">{tool.installed ? tool.login : tool.command}</p>
              </div>
              {tool.installed ? (
                <Button size="sm" variant="outline" onClick={async () => setNote((await desktop().agentSignIn(tool.id)).message)}>
                  <LogInIcon /> Sign in
                </Button>
              ) : (
                <Button
                  size="sm"
                  disabled={busy !== null || !tool.canInstall}
                  onClick={async () => {
                    setBusy(tool.id);
                    const done = await desktop().agentInstall(tool.id);
                    setNote(done.message);
                    setBusy(null);
                    await setup.refreshCatalog();
                  }}
                >
                  {busy === tool.id ? <Spinner size="sm" /> : <DownloadIcon />} Install
                </Button>
              )}
            </div>
          );
        })}
      </div>
      {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}

function Choice<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; note: string; icon: typeof SunIcon }[]; onChange: (value: T) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn("flex items-start gap-3 rounded-2xl border bg-card p-4 text-left transition hover:border-foreground/20", value === option.value && "border-primary ring-2 ring-primary/25")}
        >
          <option.icon className="mt-0.5 size-4 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">{option.label}</p>
            <p className="text-xs text-muted-foreground">{option.note}</p>
          </div>
        </button>
      ))}
    </div>
  );
}

function Sharing() {
  const [share, setShare] = useShareDefault();
  return (
    <Choice
      value={share}
      onChange={setShare}
      options={[
        { value: "relay", label: "Through the Plural relay", note: "Invites work anywhere. The relay forwards the session; your code and keys stay on this computer.", icon: GlobeIcon },
        { value: "local", label: "This computer only", note: "Nothing leaves the machine. Invites work only here.", icon: MonitorIcon },
      ]}
    />
  );
}

function About({ setup, onRunSetup }: { setup: Setup; onRunSetup: () => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-2xl border bg-card p-4 text-sm">
        <p className="font-medium">Plural for desktop</p>
        <p className="text-xs text-muted-foreground">Engine: {setup.engine?.installed ? setup.engine.command : "not installed"}</p>
        <p className="mt-2 text-xs text-muted-foreground">Interface adapted from T3 Code (MIT License).</p>
      </div>
      <Button size="sm" variant="outline" className="self-start" onClick={onRunSetup}>
        <RotateCcwIcon /> Run the setup again
      </Button>
    </div>
  );
}
