// Settings as T3 Code lays them out: a list of sections on the left, one section on the right.
import { BotIcon, CableIcon, DownloadIcon, GlobeIcon, InfoIcon, LogInIcon, MonitorIcon, MoonIcon, PaletteIcon, RotateCcwIcon, SunIcon, UserIcon, WrenchIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "~/lib/utils";
import type { Setup } from "~/state/setup";
import { desktop, type TelegramStatus } from "~/platform";
import { useTheme, type Theme } from "~/state/theme";
import { useShareDefault } from "~/state/share";
import { ProviderLogo } from "../ProviderLogo";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";
import { AccountCard } from "./AccountCard";
import { AgentPicker } from "./AgentPicker";
import { Connectors } from "./Connectors";

type Section = "account" | "ai" | "apps" | "connectors" | "sharing" | "appearance" | "about";
const SECTIONS: { id: Section; label: string; icon: typeof UserIcon }[] = [
  { id: "account", label: "Account", icon: UserIcon },
  { id: "ai", label: "AI provider", icon: BotIcon },
  { id: "apps", label: "Agent apps", icon: WrenchIcon },
  { id: "connectors", label: "Connectors", icon: CableIcon },
  { id: "sharing", label: "Sharing", icon: GlobeIcon },
  { id: "appearance", label: "Appearance", icon: PaletteIcon },
  { id: "about", label: "About", icon: InfoIcon },
];

export function Settings({ setup, telegram, initial = "account", onClose, onRunSetup }: { setup: Setup; telegram: TelegramStatus | null; initial?: Section; onClose: () => void; onRunSetup: () => void }) {
  const [section, setSection] = useState<Section>(initial);
  return (
    <div className="@container flex h-full min-h-0">
      <nav className="flex w-12 shrink-0 flex-col gap-0.5 border-e p-1.5 @3xl:w-48 @3xl:p-2">
        <p className="hidden h-[calc(var(--workspace-topbar-height)-0.5rem)] items-center px-2.5 text-xs font-medium text-muted-foreground @3xl:flex">Settings</p>
        {SECTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setSection(item.id)}
            title={item.label}
            className={cn("flex h-8 items-center justify-center gap-2 rounded-[var(--control-radius)] text-sm transition @3xl:justify-start @3xl:px-2.5", section === item.id ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground")}
          >
            <item.icon className="size-4 shrink-0" />
            <span className="hidden @3xl:inline">{item.label}</span>
          </button>
        ))}
      </nav>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="drag-region flex h-(--workspace-topbar-height) shrink-0 items-center gap-2 border-b px-6">
          <h1 className="min-w-0 flex-1 truncate text-sm font-medium">{SECTIONS.find((item) => item.id === section)?.label}</h1>
          <Button size="icon-sm" variant="ghost" onClick={onClose} title="Close settings">
            <XIcon />
          </Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn("mx-auto flex w-full min-w-0 flex-col gap-6 px-6 py-6", section === "ai" ? "max-w-5xl" : "max-w-2xl")}>
          {section === "account" ? <AccountCard account={setup.account} onChanged={setup.refresh} /> : null}
          {section === "ai" ? (setup.catalog ? <AgentPicker catalog={setup.catalog} onChanged={setup.refreshCatalog} /> : <p className="text-sm text-muted-foreground">{setup.catalogError ?? "Loading…"}</p>) : null}
          {section === "apps" ? <AgentApps setup={setup} /> : null}
          {section === "connectors" ? <Connectors telegram={telegram} /> : null}
          {section === "sharing" ? <Sharing /> : null}
          {section === "appearance" ? <Appearance /> : null}
          {section === "about" ? <About setup={setup} onRunSetup={onRunSetup} /> : null}
        </div>
        </div>
      </div>
    </div>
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

function Appearance() {
  const [theme, setTheme] = useTheme();
  return (
    <Choice<Theme>
      value={theme}
      onChange={setTheme}
      options={[
        { value: "system", label: "System", note: "Follow macOS.", icon: MonitorIcon },
        { value: "dark", label: "Dark", note: "True black, like T3 Code.", icon: MoonIcon },
        { value: "light", label: "Light", note: "Quiet zinc surfaces.", icon: SunIcon },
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
