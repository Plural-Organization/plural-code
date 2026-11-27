// Choose the AI the agent runs on: agent apps signed in with their own account, API keys, or a
// model on this computer. Every provider Plural knows, with its mark and what it still needs.
import { Alert, Chip, Description, Input, Label, ListBox, SearchField, Select, Tabs, TextField, type Key } from "@heroui/react";
import { CheckIcon, ChevronRightIcon, DownloadIcon, LogInIcon, PlayIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "~/lib/utils";
import { desktop, type Catalog, type Preset } from "~/platform";
import { ProviderLogo } from "../ProviderLogo";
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

const STATE: Record<string, { label: string; color: "success" | "warning" | "accent" | "danger" | "default" }> = {
  ready: { label: "Ready", color: "success" },
  needs_key: { label: "Needs a key", color: "warning" },
  needs_install: { label: "Not installed", color: "default" },
  needs_sdk: { label: "Needs its SDK", color: "accent" },
  needs_sign_in: { label: "Sign in", color: "warning" },
  needs_server: { label: "Not running", color: "danger" },
};

export function ReadyBadge({ state }: { state: string }) {
  const look = STATE[state] ?? { label: state.replace(/_/g, " "), color: "default" as const };
  return (
    <Chip size="sm" variant="soft" color={look.color} className="shrink-0">
      <Chip.Label>{look.label}</Chip.Label>
    </Chip>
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
    <div className="@container hero min-w-0">
    <div className={cn("grid min-h-0 gap-4", compact ? "grid-cols-1" : "grid-cols-1 @3xl:grid-cols-[minmax(0,1fr)_20rem]")}>
      <div className="flex min-w-0 flex-col gap-3">
        <Tabs selectedKey={group} onSelectionChange={(key: Key) => setGroup(String(key) as Group)}>
          <Tabs.ListContainer>
            <Tabs.List aria-label="Kinds of providers" className="w-full">
              {GROUPS.map((item) => (
                <Tabs.Tab key={item.id} id={item.id} className="flex-1 whitespace-nowrap">
                  {item.label}
                  <Tabs.Indicator />
                </Tabs.Tab>
              ))}
            </Tabs.List>
          </Tabs.ListContainer>
        </Tabs>
        <p className="text-xs text-muted-foreground">{GROUPS.find((item) => item.id === group)?.note}</p>
        {group === "keys" ? (
          <SearchField aria-label="Search providers" value={query} onChange={setQuery}>
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input placeholder="Search providers" />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
        ) : null}
        <div className="grid min-w-0 grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-2">
          {list.map((item) => {
            const current = catalog.current.preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPicked(item.id)}
                title={item.hint}
                className={cn(
                  "group relative flex min-w-0 items-center gap-3 rounded-xl border bg-card p-2.5 text-left transition hover:border-foreground/20",
                  picked === item.id && "border-primary ring-2 ring-primary/25",
                )}
              >
                <ProviderLogo id={item.id} label={item.label} size={32} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium">{item.label}</span>
                    {current ? <CheckIcon className="size-3.5 shrink-0 text-primary" aria-label="The agent now" /> : null}
                  </span>
                  <span className="block truncate text-2xs text-muted-foreground">{item.hint}</span>
                </span>
                <ReadyBadge state={item.readiness.state} />
              </button>
            );
          })}
          {list.length === 0 ? <p className="col-span-full py-6 text-center text-sm text-muted-foreground">Nothing matches.</p> : null}
        </div>
      </div>
      {preset !== null ? <ProviderPanel key={preset.id} preset={preset} catalog={catalog} onChanged={onChanged} /> : null}
    </div>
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
    <div className="order-first flex h-fit min-w-0 flex-col gap-4 rounded-2xl border bg-card p-4 @3xl:sticky @3xl:top-0 @3xl:order-none">
      <div className="flex items-center gap-3">
        <ProviderLogo id={preset.id} label={preset.label} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{preset.label}</p>
          <p className="text-xs text-muted-foreground">{preset.hint}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ReadyBadge state={state} />
        {current ? (
          <Chip size="sm" variant="soft" color="accent">
            <Chip.Label>The agent now</Chip.Label>
          </Chip>
        ) : null}
        {preset.key.set ? (
          <Chip size="sm" variant="soft">
            <Chip.Label>Key ····{preset.key.last4}</Chip.Label>
          </Chip>
        ) : null}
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
        <TextField value={key} onChange={setKey} type="password" name={`key-${preset.id}`}>
          <Label>API key</Label>
          <Input placeholder={preset.key.set ? "Saved · paste a new one to replace it" : (preset.keyEnv[0] ?? "Paste the key")} autoComplete="off" spellCheck={false} className="font-mono" />
          <Description>Kept on this computer only.</Description>
        </TextField>
      ) : null}
      {preset.models.length > 0 ? (
        <Select value={model} onChange={(value) => setModel(String(value as Key))}>
          <Label>Model</Label>
          <Select.Trigger>
            <Select.Value />
            <Select.Indicator />
          </Select.Trigger>
          <Select.Popover>
            <ListBox>
              {preset.models.map((item) => (
                <ListBox.Item key={item} id={item} textValue={item}>
                  {item}
                  <ListBox.ItemIndicator />
                </ListBox.Item>
              ))}
            </ListBox>
          </Select.Popover>
        </Select>
      ) : null}
      <div className="flex flex-col gap-2">
        {result !== null ? (
          <Alert status={result.ok ? "success" : "danger"}>
            <Alert.Indicator />
            <Alert.Content>
              <Alert.Description>{result.message || (result.ok ? "Done." : "That did not work.")}</Alert.Description>
            </Alert.Content>
          </Alert>
        ) : null}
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
