// Switch the session's agent from the composer: the providers this computer can run, each with
// its mark, and their models one level in. A choice applies to the running session at once.
import { CheckIcon, ChevronDownIcon, Settings2Icon } from "lucide-react";
import { useState } from "react";
import { cn } from "~/lib/utils";
import { desktop, type Preset } from "~/platform";
import { useSetupContext } from "~/state/context";
import { ProviderLogo } from "../ProviderLogo";
import { Spinner } from "../ui/spinner";
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuSeparator, MenuSub, MenuSubPopup, MenuSubTrigger, MenuTrigger } from "../ui/menu";

const GROUPS: { id: string; label: string; of: (preset: Preset) => boolean }[] = [
  { id: "apps", label: "Agent apps", of: (preset) => preset.connection === "oauth" },
  { id: "keys", label: "API keys", of: (preset) => preset.connection === "api_key" },
  { id: "local", label: "On this computer", of: (preset) => preset.connection === "local" },
];

/** "Claude Code · claude-opus-5-5" as the host names its agent. */
function parse(agent: string): { label: string; model: string } {
  const [label = "", ...rest] = agent.split(" · ");
  return { label, model: rest.join(" · ") };
}

export function ModelPicker({ room, agent, disabled, onDone, onSetUp }: { room: string; agent: string; disabled: boolean; onDone: (text: string) => void; onSetUp: () => void }) {
  const setup = useSetupContext();
  const [busy, setBusy] = useState(false);
  const now = parse(agent);
  const presets = (setup?.catalog?.presets ?? []).filter((preset) => preset.readiness.state === "ready" && preset.id !== "demo");
  const current = setup?.catalog?.presets.find((preset) => preset.label === now.label) ?? null;

  const pick = async (preset: Preset, model: string | null) => {
    setBusy(true);
    try {
      const result = await desktop().configure(room, preset.id, model);
      onDone(result.ok ? `Now ${preset.label}${model ? ` · ${model}` : ""}` : `Could not switch: ${result.error ?? "unknown error"}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Menu>
      <MenuTrigger
        disabled={disabled || busy}
        className="inline-flex h-7 max-w-64 min-w-0 items-center gap-1.5 rounded-lg px-1.5 text-xs text-foreground/85 transition hover:bg-accent disabled:opacity-60"
        title="Switch the model for this session"
      >
        {busy ? <Spinner size="xs" /> : current ? <ProviderLogo id={current.id} label={current.label} size={18} /> : null}
        <span className="truncate">{now.model || now.label || "Pick a model"}</span>
        <ChevronDownIcon className="size-3 shrink-0 text-muted-foreground" />
      </MenuTrigger>
      <MenuPopup align="start" side="top" className="max-h-96 min-w-64">
        {GROUPS.map((group) => {
          const list = presets.filter(group.of);
          if (list.length === 0) return null;
          return (
            <MenuGroup key={group.id}>
              <MenuGroupLabel>{group.label}</MenuGroupLabel>
              {list.map((preset) =>
                preset.models.length > 1 ? (
                  <MenuSub key={preset.id}>
                    <MenuSubTrigger>
                      <ProviderLogo id={preset.id} label={preset.label} size={18} />
                      <span className="flex-1 truncate">{preset.label}</span>
                      {current?.id === preset.id ? <CheckIcon className="size-3.5 text-primary" /> : null}
                    </MenuSubTrigger>
                    <MenuSubPopup className="max-h-80 min-w-52">
                      {preset.models.map((model) => (
                        <MenuItem key={model} onClick={() => void pick(preset, model)}>
                          <span className={cn("flex-1 truncate font-mono text-xs", current?.id === preset.id && now.model === model && "text-primary")}>{model}</span>
                          {current?.id === preset.id && now.model === model ? <CheckIcon className="size-3.5 text-primary" /> : null}
                        </MenuItem>
                      ))}
                    </MenuSubPopup>
                  </MenuSub>
                ) : (
                  <MenuItem key={preset.id} onClick={() => void pick(preset, preset.models[0] ?? null)}>
                    <ProviderLogo id={preset.id} label={preset.label} size={18} />
                    <span className="flex-1 truncate">{preset.label}</span>
                    {current?.id === preset.id ? <CheckIcon className="size-3.5 text-primary" /> : null}
                  </MenuItem>
                ),
              )}
            </MenuGroup>
          );
        })}
        <MenuSeparator />
        <MenuItem onClick={onSetUp}>
          <Settings2Icon /> Set up more providers…
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
