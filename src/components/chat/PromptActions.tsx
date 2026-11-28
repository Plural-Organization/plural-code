// What the host can do with a prompt already in the timeline: start a branch of the session
// right before it, or start one and send the same prompt again there.
import { GitBranchIcon, RotateCcwIcon } from "lucide-react";
import { t } from "~/i18n";
import { cn } from "~/lib/utils";
import { Spinner } from "../ui/spinner";

export type BranchAction = (promptId: string, text: string, retry: boolean) => void;

export function PromptActions({ promptId, text, mine, busy, locked, onBranch }: { promptId: string; text: string; mine: boolean; busy: "branch" | "retry" | null; locked: boolean; onBranch: BranchAction }) {
  return (
    <div
      className={cn(
        "flex items-center gap-0.5 opacity-0 transition-opacity duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:opacity-100 focus-within:opacity-100",
        busy !== null && "opacity-100",
        "-mt-0.5 -mb-2",
        mine ? "me-0.5" : "ms-6.5",
      )}
    >
      <ActionButton label={t("Branch from here")} hint={t("Start a new session with everything before this prompt")} busy={busy === "branch"} disabled={locked} onClick={() => onBranch(promptId, text, false)}>
        <GitBranchIcon />
      </ActionButton>
      <ActionButton label={t("Retry from here")} hint={t("Start a new session before this prompt and send it again")} busy={busy === "retry"} disabled={locked} onClick={() => onBranch(promptId, text, true)}>
        <RotateCcwIcon />
      </ActionButton>
    </div>
  );
}

function ActionButton({ label, hint, busy, disabled, onClick, children }: { label: string; hint: string; busy: boolean; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={hint}
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-6 items-center gap-1 rounded-md px-1.5 text-2xs text-muted-foreground outline-none transition-[color,background-color,scale] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97] disabled:pointer-events-none disabled:opacity-60 [&_svg]:size-3"
    >
      {busy ? <Spinner size="xs" /> : children}
      {label}
    </button>
  );
}
