// First run: the engine, the account, the AI, the chat apps, then a project. Each step says what
// it is for and can be done later from Settings, except the engine, without which nothing runs.
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, CopyIcon, FolderPlusIcon, RefreshCwIcon, TerminalIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "~/lib/utils";
import type { Setup } from "~/state/setup";
import { desktop, type TelegramStatus } from "~/platform";
import { LogoMark } from "../LogoMark";
import { ProviderLogo } from "../ProviderLogo";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";
import { AccountCard } from "./AccountCard";
import { AgentPicker } from "./AgentPicker";
import { Connectors } from "./Connectors";

type Step = "welcome" | "engine" | "account" | "ai" | "connectors" | "done";
const STEPS: { id: Step; label: string }[] = [
  { id: "welcome", label: "Welcome" },
  { id: "engine", label: "Engine" },
  { id: "account", label: "Account" },
  { id: "ai", label: "AI" },
  { id: "connectors", label: "Connectors" },
  { id: "done", label: "Start" },
];

const SHOWCASE = ["claude_code", "codex_cli", "gemini_cli", "copilot_cli", "cursor_cli", "openrouter", "ollama", "deepseek"];

export function Onboarding({ setup, telegram, onFinish, onOpenFolder }: { setup: Setup; telegram: TelegramStatus | null; onFinish: () => void; onOpenFolder: () => void }) {
  const [step, setStep] = useState<Step>("welcome");
  const index = STEPS.findIndex((item) => item.id === step);
  const go = (offset: number) => setStep(STEPS[Math.min(STEPS.length - 1, Math.max(0, index + offset))]!.id);
  const engineReady = setup.engine?.installed === true && setup.engine.problem === null;
  const aiReady = setup.catalog?.presets.find((preset) => preset.id === setup.catalog?.current.preset)?.readiness.state === "ready";
  const canNext = step !== "engine" || engineReady;

  return (
    <div className="onboarding-stage relative flex h-full flex-col overflow-hidden">
      <div className="drag-region flex h-(--workspace-topbar-height) shrink-0 items-center justify-center">
        <ol className="no-drag flex items-center gap-1.5">
          {STEPS.map((item, position) => (
            <li key={item.id} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => position <= index && setStep(item.id)}
                className={cn(
                  "flex h-6 items-center gap-1.5 rounded-full px-2.5 text-2xs font-medium transition",
                  position === index ? "bg-foreground text-background" : position < index ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {position < index ? <CheckIcon className="size-3" /> : null}
                {item.label}
              </button>
              {position < STEPS.length - 1 ? <span className="h-px w-4 bg-border" /> : null}
            </li>
          ))}
        </ol>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn("mx-auto flex min-h-full w-full flex-col justify-center px-6 py-8", step === "ai" ? "max-w-4xl" : "max-w-xl")}>
          {step === "welcome" ? (
            <div className="flex flex-col items-center gap-6 text-center">
              <div className="relative">
                <div className="absolute inset-0 -z-1 scale-150 rounded-full bg-primary/25 blur-3xl" />
                <LogoMark className="size-20 text-foreground" />
              </div>
              <div className="space-y-3">
                <h1 className="text-4xl font-semibold tracking-tight text-balance">One coding agent. Your whole team.</h1>
                <p className="mx-auto max-w-md text-base text-muted-foreground text-pretty">Plural runs the agent on your computer with your model. Teammates join the same session, prompt it, and every risky step waits for your yes.</p>
              </div>
              <div className="flex gap-2">
                {SHOWCASE.map((id) => (
                  <ProviderLogo key={id} id={id} size={36} />
                ))}
              </div>
              <Button size="lg" className="h-11 rounded-xl px-6" onClick={() => go(1)}>
                Set up Plural <ArrowRightIcon />
              </Button>
            </div>
          ) : null}

          {step === "engine" ? (
            <Section title="The Plural engine" note="The app drives plural-host, the part that runs sessions and the agent on this computer.">
              {setup.loading ? (
                <Spinner tone="muted" />
              ) : engineReady ? (
                <div className="flex items-center gap-3 rounded-2xl border bg-card p-4">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-success/15 text-success">
                    <CheckIcon />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Installed and working</p>
                    <p className="truncate font-mono text-2xs text-muted-foreground">{setup.engine?.command}</p>
                  </div>
                </div>
              ) : (
                <EngineInstall problem={setup.engine?.problem ?? null} onCheck={setup.refresh} />
              )}
            </Section>
          ) : null}

          {step === "account" ? (
            <Section title="Your Plural account" note="Sign in to share sessions through the Plural relay and to join your team. You can do this later.">
              <AccountCard account={setup.account} onChanged={setup.refresh} />
            </Section>
          ) : null}

          {step === "ai" ? (
            <Section title="Pick the AI" note="The agent can run on an app you already pay for, an API key, or a model on this computer. You can switch any time.">
              {setup.catalog ? <AgentPicker catalog={setup.catalog} onChanged={setup.refreshCatalog} /> : <p className="text-sm text-muted-foreground">{setup.catalogError ?? "Loading the providers…"}</p>}
            </Section>
          ) : null}

          {step === "connectors" ? (
            <Section title="Reach sessions from chat" note="Connect a chat app to prompt the agent and answer its requests from your phone.">
              <Connectors telegram={telegram} />
            </Section>
          ) : null}

          {step === "done" ? (
            <div className="flex flex-col items-center gap-5 text-center">
              <span className="flex size-14 items-center justify-center rounded-2xl bg-success/15 text-success">
                <CheckIcon className="size-7" />
              </span>
              <div className="space-y-2">
                <h2 className="text-3xl font-semibold tracking-tight">You are set</h2>
                <p className="text-sm text-muted-foreground">{aiReady ? "Open a project folder and start the first session." : "Pick an AI in Settings before the first prompt, or start with the demo agent."}</p>
              </div>
              <Button
                size="lg"
                className="h-11 rounded-xl px-6"
                onClick={() => {
                  onFinish();
                  onOpenFolder();
                }}
              >
                <FolderPlusIcon /> Open a project folder
              </Button>
              <button type="button" className="text-xs text-muted-foreground hover:text-foreground" onClick={onFinish}>
                Later
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {step !== "welcome" && step !== "done" ? (
        <div className="flex shrink-0 items-center justify-between border-t px-6 py-3">
          <Button size="sm" variant="ghost-muted" onClick={() => go(-1)}>
            <ArrowLeftIcon /> Back
          </Button>
          <div className="flex items-center gap-2">
            {step === "account" || step === "connectors" ? (
              <Button size="sm" variant="ghost-muted" onClick={() => go(1)}>
                Skip
              </Button>
            ) : null}
            <Button size="sm" disabled={!canNext} onClick={() => go(1)}>
              Continue <ArrowRightIcon />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Section({ title, note, children }: { title: string; note: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">{note}</p>
      </div>
      {children}
    </div>
  );
}

function EngineInstall({ problem, onCheck }: { problem: string | null; onCheck: () => Promise<void> }) {
  const [command, setCommand] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <p className="text-sm">{problem ? `plural-host answered with a problem: ${problem}` : "plural-host is not on this computer yet. The installer puts it in ~/.local/bin and needs no admin rights."}</p>
      {command !== null ? (
        <div className="flex items-center gap-2 rounded-xl bg-code px-3 py-2 font-mono text-2xs">
          <span className="min-w-0 flex-1 truncate">{command}</span>
          <Button size="icon-xs" variant="ghost" onClick={() => void desktop().copy(command)}>
            <CopyIcon />
          </Button>
        </div>
      ) : null}
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={async () => {
            const opened = await desktop().installEngine();
            setCommand(opened.command);
          }}
        >
          <TerminalIcon /> Install in Terminal
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={checking}
          onClick={async () => {
            setChecking(true);
            await onCheck();
            setChecking(false);
          }}
        >
          {checking ? <Spinner size="sm" /> : <RefreshCwIcon />} Check again
        </Button>
      </div>
    </div>
  );
}
