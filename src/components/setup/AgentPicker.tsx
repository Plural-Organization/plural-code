// Choose the AI the agent runs on: agent apps signed in with their own account, API keys, or a
// model on this computer. Every provider Plural knows, with its mark and what it still needs.
import { CheckIcon, ChevronRightIcon, DownloadIcon, KeyRoundIcon, LogInIcon, PlayIcon, SearchIcon, ServerIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "~/lib/utils";
import { desktop, type Catalog, type Preset } from "~/platform";
import { ProviderLogo } from "../ProviderLogo";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";

type Group = "apps" | "keys" | "local";

const GROUPS: { id: Group; label: string; note: string }[] = [
  { id: "apps", label: "Agent apps", note: "Use the subscription you already have: Claude Code, Codex, Gemini and more sign in with their own account." },
  { id: "keys", label: "API keys", note: "Pay per token with a provider's API key. The key stays on this computer." },
  { id: "local", label: "On this computer", note: "A model served on your machine, such as Ollama." },
];

function groupOf(preset: Preset): Group {
  if (preset.connection === "oauth") return "apps";
  if (preset.connection === "local") return "local";
  return "keys";
}

const STATE: Record<string, { label: string; tone: "success" | "warning" | "info" | "error" }> = {
  ready: { label: "Ready", tone: "success" },
  needs_key: { label: "Needs a key", tone: "warning" },
  needs_install: { label: "Not installed", tone: "info" },
  needs_sdk: { label: "Needs its SDK", tone: "info" },
  needs_sign_in: { label: "Sign in", tone: "warning" },
  needs_server: { label: "Not running", tone: "error" },
};

export function ReadyBadge({ state }: { state: string }) {
  const look = STATE[state] ?? { label: state.replace(/_/g, " "), tone: "info" as const };
  return (
    <Badge variant={look.tone} size="sm" className="shrink-0">
      {look.label}
    </Badge>
  );
}

export function AgentPicker({ catalog, onChanged, compact = false }: { catalog: Catalog; onChanged: () => Promise<void>; compact?: boolean }) {
  const [group, setGroup] = useState<Group>(() => groupOf(catalog.presets.find((preset) => preset.id === catalog.current.preset) ?? catalog.presets[0]!));
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string>(catalog.current.preset);
  const list = useMemo(
    () =>
      catalog.presets
        .filter((preset) => preset.id !== "demo" && groupOf(preset) === group)
        .filter((preset) => query.trim() === "" || `${preset.label} ${preset.id} ${preset.hint}`.toLowerCase().includes(query.trim().toLowerCase()))
        .sort((a, b) => Number(b.readiness.state === "ready") - Number(a.readiness.state === "ready")),
    [catalog, group, query],
  );
  const preset = catalog.presets.find((item) => item.id === picked) ?? null;

  return (
    <div className={cn("grid min-h-0 gap-4", compact ? "grid-cols-1" : "grid-cols-[minmax(0,1fr)_minmax(0,22rem)]")}>
      <div className="flex min-h-0 flex-col gap-3">
        <div className="flex items-center gap-1 rounded-xl border bg-card p-1">
          {GROUPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setGroup(item.id)}
              className={cn("h-7 flex-1 rounded-lg px-3 text-xs font-medium transition", group === item.id ? "bg-foreground text-background shadow-sm" : "text-muted-foreground hover:text-foreground")}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{GROUPS.find((item) => item.id === group)?.note}</p>
        {group === "keys" ? (
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search providers" className="h-8 w-full rounded-lg border border-input bg-background ps-8 pe-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" />
          </div>
        ) : null}
        <div className="grid min-h-0 grid-cols-2 gap-2 overflow-y-auto pe-1 sm:grid-cols-3">
          {list.map((item) => {
            const current = catalog.current.preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPicked(item.id)}
                className={cn(
                  "group relative flex min-w-0 flex-col items-start gap-2.5 rounded-2xl border bg-card p-3 text-left transition hover:border-foreground/20 hover:shadow-sm",
                  picked === item.id && "border-primary ring-2 ring-primary/25",
                )}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <ProviderLogo id={item.id} label={item.label} size={34} />
                  {current ? (
                    <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground" title="The agent now">
                      <CheckIcon className="size-3" />
                    </span>
                  ) : null}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.label}</p>
                  <p className="line-clamp-2 text-2xs text-muted-foreground">{item.hint}</p>
                </div>
                <ReadyBadge state={item.readiness.state} />
              </button>
            );
          })}
          {list.length === 0 ? <p className="col-span-full py-6 text-center text-sm text-muted-foreground">Nothing matches.</p> : null}
        </div>
      </div>
      {preset !== null ? <ProviderPanel key={preset.id} preset={preset} catalog={catalog} onChanged={onChanged} /> : null}
    </div>
  );
}

function ProviderPanel({ preset, catalog, onChanged }: { preset: Preset; catalog: Catalog; onChanged: () => Promise<void> }) {
  const [key, setKey] = useState("");
  const [model, setModel] = useState(preset.saved?.model || preset.models[0] || "");
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const tool = catalog.tools.find((item) => item.id === preset.tool) ?? null;
  const current = catalog.current.preset === preset.id;
  const state = preset.readiness.state;

  const act = async (name: string, work: () => Promise<{ ok: boolean; message: string }>, refresh = true) => {
    setBusy(name);
    setResult(null);
    try {
      const outcome = await work();
      setResult(outcome);
      if (refresh) await onChanged();
      return outcome.ok;
    } finally {
      setBusy(null);
    }
  };

  const useIt = async () => {
    if (preset.needsKey && key.trim() !== "") {
      const saved = await act("key", () => desktop().agentKey(preset.id, key), false);
      if (!saved) return;
      setKey("");
    }
    const tested = await act("test", () => desktop().agentTest(preset.id, model || null), false);
    if (!tested) return;
    await act("use", () => desktop().agentUse(preset.id, model || null));
    setResult({ ok: true, message: `${preset.label} answers. It is now the agent for new sessions.` });
  };

  return (
    <div className="flex min-h-0 flex-col gap-4 rounded-2xl border bg-card p-4">
      <div className="flex items-center gap-3">
        <ProviderLogo id={preset.id} label={preset.label} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{preset.label}</p>
          <p className="text-xs text-muted-foreground">{preset.hint}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ReadyBadge state={state} />
        {current ? <Badge variant="outline" size="sm">The agent now</Badge> : null}
        {preset.key.set ? <Badge variant="secondary" size="sm">Key ····{preset.key.last4}</Badge> : null}
      </div>
      {preset.readiness.detail && state !== "ready" ? <p className="text-xs text-muted-foreground">{preset.readiness.detail}</p> : null}

      {tool !== null && !tool.installed ? (
        <Button size="sm" variant="outline" disabled={busy !== null || !tool.canInstall} onClick={() => void act("install", () => desktop().agentInstall(tool.id))}>
          {busy === "install" ? <Spinner size="sm" /> : <DownloadIcon />} Install {tool.label}
        </Button>
      ) : null}
      {tool !== null && tool.installed ? (
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void act("sign", () => desktop().agentSignIn(tool.id), false)}>
          <LogInIcon /> Sign in to {tool.label}
        </Button>
      ) : null}
      {state === "needs_sdk" && preset.extra ? (
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void act("install", () => desktop().agentInstall(preset.extra!))}>
          {busy === "install" ? <Spinner size="sm" /> : <DownloadIcon />} Install the {preset.extra} SDK
        </Button>
      ) : null}
      {preset.needsKey ? (
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          <span className="flex items-center gap-1.5">
            <KeyRoundIcon className="size-3.5 text-muted-foreground" /> API key
          </span>
          <input
            type="password"
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder={preset.key.set ? "Saved · paste a new one to replace it" : (preset.keyEnv[0] ?? "Paste the key")}
            autoComplete="off"
            spellCheck={false}
            className="h-8 rounded-lg border border-input bg-background px-2.5 font-mono text-xs font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      ) : null}
      {preset.models.length > 0 ? (
        <label className="flex flex-col gap-1.5 text-xs font-medium">
          <span className="flex items-center gap-1.5">
            <ServerIcon className="size-3.5 text-muted-foreground" /> Model
          </span>
          <select value={model} onChange={(event) => setModel(event.target.value)} className="h-8 rounded-lg border border-input bg-background px-2 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {preset.models.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="mt-auto flex flex-col gap-2">
        {result !== null ? <p className={cn("rounded-lg px-2.5 py-1.5 text-xs", result.ok ? "bg-success/10 text-success-foreground" : "bg-destructive/10 text-destructive-foreground")}>{result.message || (result.ok ? "Done." : "That did not work.")}</p> : null}
        <div className="flex gap-2">
          <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void act("test", () => desktop().agentTest(preset.id, model || null), false)}>
            {busy === "test" ? <Spinner size="sm" /> : <PlayIcon />} Test
          </Button>
          <Button size="sm" className="flex-1" disabled={busy !== null || (preset.needsKey && !preset.key.set && key.trim() === "")} onClick={() => void useIt()}>
            {busy === "use" || busy === "key" ? <Spinner size="sm" /> : <ChevronRightIcon />} {current ? "Save" : `Use ${preset.label}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
