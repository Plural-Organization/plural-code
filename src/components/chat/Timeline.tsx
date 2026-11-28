// The session's feed laid out like T3 Code's timeline (https://github.com/pingdotgg/t3code, MIT
// License): the host's own turns right-aligned in a bubble, the agent's answers as open prose,
// tool calls as compact work rows, and the room's people with their names.
import type { FeedItem } from "@plural/client";
import {
  AlertTriangleIcon,
  CheckIcon,
  ChevronRightIcon,
  FileDiffIcon,
  InfoIcon,
  MessageSquareIcon,
  SquareTerminalIcon,
  CircleHelpIcon,
  WrenchIcon,
  XIcon,
} from "lucide-react";
import { useState, type CSSProperties } from "react";
import { cn } from "~/lib/utils";
import { Spinner } from "../ui/spinner";
import { Markdown } from "./Markdown";
import { Critter } from "../details/Crew";
import { Activity } from "./Activity";
import type { Activity as Current } from "~/lib/activity";

type Item<K extends FeedItem["kind"]> = Extract<FeedItem, { kind: K }>;

// Everyone gets a soft orb of colour, the same one every time for the same person, as on plrl.host.
export const ORBS: [string, string, string][] = [
  ["#b4e1ee", "#35b6e6", "#6c63f2"],
  ["#b6ecd0", "#3fcf8e", "#2f7fe0"],
  ["#d9c8f5", "#a56cf0", "#5b45e6"],
  ["#f7d9bd", "#f59a4a", "#e0503a"],
  ["#f6c9d6", "#ee6a9a", "#a13fd8"],
  ["#f3ecb4", "#e8c53a", "#39b57a"],
  ["#c5d4f7", "#5a86f0", "#30c4c0"],
  ["#f4c7bd", "#ea6a4f", "#d9367a"],
  ["#c9f0e6", "#34c7a8", "#8a5cf0"],
  ["#e6d3f2", "#c76ee0", "#ec6a7a"],
  ["#d6e9b8", "#8ccb45", "#2fa8c9"],
];

export function orbStyle(index: number, hash = index * 7): CSSProperties {
  const [base, middle, core] = ORBS[index % ORBS.length]!;
  return { background: `radial-gradient(circle at ${54 + (hash % 24)}% ${58 + (hash % 19)}%, ${core} 0, ${middle} 34%, transparent 68%), ${base}` };
}

export function orbFor(seed: string): CSSProperties {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const [base, middle, core] = ORBS[hash % ORBS.length]!;
  return { background: `radial-gradient(circle at ${54 + (hash % 24)}% ${58 + (hash % 19)}%, ${core} 0, ${middle} 34%, transparent 68%), ${base}` };
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return <span className={cn("inline-block size-5 shrink-0 rounded-full shadow-[inset_0_1px_1px_rgb(255_255_255/45%),0_1px_2px_rgb(0_0_0/30%)]", className)} style={orbFor(name)} title={name} aria-hidden />;
}

function UserRow({ item, mine }: { item: Item<"user">; mine: boolean }) {
  return (
    <div className={cn("group flex flex-col gap-1", mine ? "items-end" : "items-start")}>
      {!mine ? (
        <div className="flex items-center gap-1.5 ps-1 text-xs text-muted-foreground">
          <Avatar name={item.name} />
          <span className="font-medium text-foreground/80">{item.name}</span>
          {item.role !== "host" ? <span className="text-guest-foreground">guest</span> : null}
          {item.viaProposal ? <span>· approved by the host</span> : null}
        </div>
      ) : null}
      <div
        className={cn(
          "min-w-0 max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap wrap-break-word",
          item.role !== "host" && !mine ? "bg-guest-surface text-message-foreground" : "bg-message text-message-foreground",
        )}
        data-user-message-bubble=""
      >
        {item.via ? <span className="me-1 font-mono text-xs text-muted-foreground">/{item.via}</span> : null}
        {item.text}
        {item.files && item.files.length > 0 ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {item.files.map((file) => (
              <span key={file} className="rounded-md bg-background/60 px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
                {file}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function ChatRow({ item }: { item: Item<"chat"> }) {
  return (
    <div className={cn("flex items-start gap-2", item.mine && "flex-row-reverse")}>
      <Avatar name={item.name} className="mt-0.5" />
      <div className={cn("flex min-w-0 max-w-[75%] flex-col gap-0.5", item.mine && "items-end")}>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/80">{item.mine ? "You" : item.name}</span>
          {item.toName ? <span>→ {item.toName}</span> : null}
          {item.agentSees ? (
            <span className="inline-flex items-center gap-0.5" title="The agent reads this before its next run">
              <MessageSquareIcon className="size-3" /> the agent reads it
            </span>
          ) : null}
        </div>
        <div
          className={cn(
            "rounded-2xl border px-3 py-1.5 text-sm whitespace-pre-wrap wrap-break-word",
            item.mentioned ? "border-primary/40 bg-primary/8" : "bg-card",
          )}
        >
          {item.text}
        </div>
      </div>
    </div>
  );
}

function toolIcon(name: string) {
  if (name === "bash" || name === "shell" || name === "run") return SquareTerminalIcon;
  if (name === "ask_user") return CircleHelpIcon;
  if (/edit|write|patch/.test(name)) return FileDiffIcon;
  return WrenchIcon;
}

function ToolRow({ item }: { item: Item<"tool"> }) {
  const [open, setOpen] = useState(false);
  const Icon = toolIcon(item.call.name);
  const body = item.status === "running" ? item.live : item.diff ?? item.output;
  const canOpen = body.trim() !== "";
  return (
    <div className="min-w-0">
      <button
        type="button"
        disabled={!canOpen}
        onClick={() => setOpen((value) => !value)}
        className="group/work flex w-full min-w-0 items-center gap-2 rounded-lg px-1 py-0.5 text-left text-sm text-muted-foreground enabled:hover:text-foreground"
      >
        <span
          className={cn(
            "flex size-4 items-center justify-center",
            item.status === "failed" ? "text-tool-error-icon" : item.status === "running" ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {item.status === "running" ? <Spinner size="sm" /> : item.status === "failed" ? <XIcon className="size-4" /> : <Icon className="size-4" />}
        </span>
        <span className={cn("shrink-0 font-medium", item.status === "running" && "live-tool-shine text-foreground")}>{item.call.name === "ask_user" ? (item.status === "running" ? "Asking" : "Asked") : item.call.name}</span>
        <span className="min-w-0 truncate font-mono text-xs">{item.call.subject}</span>
        {canOpen ? (
          <ChevronRightIcon className={cn("ms-auto size-3.5 shrink-0 opacity-0 transition group-hover/work:opacity-100", open && "rotate-90 opacity-100")} />
        ) : null}
      </button>
      {open && canOpen ? (
        <pre className="ms-6 mt-1 max-h-80 overflow-auto rounded-xl border bg-code px-3 py-2 font-mono text-xs leading-relaxed whitespace-pre-wrap text-foreground/85">
          {item.diff !== null && item.status !== "running" ? <Diff text={item.diff} /> : body}
        </pre>
      ) : null}
    </div>
  );
}

/** A task the agent handed to a teammate's agent, shown as that agent: who it is, what it was
 * asked, its steps while it works on their computer, and its report as its own message. */
function TeammateRow({ item }: { item: Item<"tool"> }) {
  // A teammate's lent agent (teammate), or another session of the team (ask_session, owner/repo).
  const session = item.call.name === "ask_session" ? String(item.call.args["session"] ?? "") : null;
  const person = session ? (session.split("/")[0] ?? "A teammate") : String(item.call.args["person"] ?? "A teammate");
  const task = String(item.call.args["task"] ?? item.call.args["request"] ?? "");
  const footer = item.output.match(/\n\n\[(.+?) · (.+?)\]\s*$/);
  const firstLive = item.live.split("\n")[0] ?? "";
  const agent = session ? `session · ${session.split("/").slice(1).join("/")}` : (footer?.[2] ?? (firstLive.startsWith(`${person}'s `) ? firstLive.slice(person.length + 3) : "agent"));
  const steps = item.live.split("\n").filter((line) => line.startsWith("· ")).map((line) => line.slice(2));
  const took = item.live.includes(" took it") || item.live.includes(" let it in");
  const report = footer ? item.output.slice(0, footer.index).trim() : item.output.trim();
  const status =
    item.status === "running" ? (took ? (session ? "working in their repo" : "working on their computer") : session ? `waiting for ${person} to let it in` : `waiting for ${person} to take it`) : item.status === "failed" ? "did not report back" : "reported back";
  return (
    <div className="teammate-row flex min-w-0 items-start gap-2.5">
      <span className="relative mt-0.5 shrink-0">
        <Avatar name={person} className="size-7" />
        <span className="absolute -end-1.5 -bottom-1.5 rounded-md bg-background p-px">
          <Critter name={person} mood={item.status === "running" ? (took ? "working" : "idle") : item.status === "failed" ? "failed" : "done"} size={16} />
        </span>
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 items-baseline gap-1.5 text-xs">
          <span className="font-medium text-foreground">{person}'s {agent}</span>
          <span className={cn("truncate text-muted-foreground", item.status === "running" && "activity-dots")}>{status}</span>
        </div>
        <p className="line-clamp-2 border-s-2 border-foreground/10 ps-2.5 text-xs leading-relaxed text-muted-foreground" title={task}>
          {task}
        </p>
        {item.status === "running" && steps.length > 0 ? (
          <ol className="flex flex-col gap-0.5 ps-2.5 font-mono text-2xs">
            {steps.slice(-3).map((line, index, list) => (
              <li key={`${steps.length}-${index}`} className={cn("truncate", index === list.length - 1 ? "text-foreground/75" : "text-muted-foreground/55")}>
                {line}
              </li>
            ))}
          </ol>
        ) : null}
        {item.status === "ok" && report ? (
          <div className="min-w-0 rounded-2xl rounded-tl-md bg-card px-3.5 py-2.5 ring-1 ring-foreground/8">
            <Markdown text={report} />
          </div>
        ) : null}
        {item.status === "failed" ? <p className="text-xs text-muted-foreground">{report.replace(/^Error:\s*/, "")}</p> : null}
      </div>
    </div>
  );
}

function Diff({ text }: { text: string }) {
  return (
    <>
      {text.split("\n").map((line, index) => (
        <div
          key={index}
          className={cn(
            line.startsWith("+") && !line.startsWith("+++") && "bg-diff-addition/12 text-diff-addition-foreground",
            line.startsWith("-") && !line.startsWith("---") && "bg-diff-deletion/12 text-diff-deletion-foreground",
            line.startsWith("@@") && "text-info-foreground",
          )}
        >
          {line || " "}
        </div>
      ))}
    </>
  );
}

function NoticeRow({ item }: { item: Item<"notice"> }) {
  const tone = item.tone;
  const Icon = tone === "danger" ? AlertTriangleIcon : tone === "warn" ? AlertTriangleIcon : tone === "ok" ? CheckIcon : InfoIcon;
  const long = item.text.includes("\n");
  return (
    <div
      className={cn(
        "flex items-start gap-2 text-xs",
        tone === "danger" && "text-destructive-foreground",
        tone === "warn" && "text-warning-foreground",
        tone === "ok" && "text-success-foreground",
        (tone === "dim" || tone === "accent") && "text-muted-foreground",
        long && "rounded-xl border bg-card px-3 py-2",
      )}
    >
      <Icon className="mt-0.5 size-3.5 shrink-0" />
      <span className={cn("min-w-0 whitespace-pre-wrap wrap-break-word", long && "font-mono text-foreground/85")}>{item.text}</span>
    </div>
  );
}

function CardRow({ title, text }: { title: string; text: string }) {
  return (
    <div className="rounded-2xl border bg-card px-4 py-3">
      <p className="mb-2 text-xs font-medium text-muted-foreground">{title}</p>
      <Markdown text={text} />
    </div>
  );
}

export function Timeline({ items, meId, activity }: { items: FeedItem[]; meId: string | null; activity: Current | null }) {
  return (
    <div className="mx-auto flex w-full max-w-(--chat-content-max-width) flex-col gap-4 px-(--workspace-gutter) pt-4 pb-6">
      {items.map((item) => {
        switch (item.kind) {
          case "banner":
            return null;
          case "user":
            return <UserRow key={item.id} item={item} mine={item.participantId === meId} />;
          case "assistant":
            return item.text.trim() === "" ? null : <Markdown key={item.id} text={item.text} streaming={item.streaming} className="px-1" />;
          case "tool":
            return item.call.name === "teammate" || item.call.name === "ask_session" ? <TeammateRow key={item.id} item={item} /> : <ToolRow key={item.id} item={item} />;
          case "chat":
            return <ChatRow key={item.id} item={item} />;
          case "notice":
            return <NoticeRow key={item.id} item={item} />;
          case "briefing":
            return <CardRow key={item.id} title={`Briefing from ${item.from}${item.update ? " (update)" : ""}`} text={item.text} />;
          case "shown":
            return <CardRow key={item.id} title={`/${item.command} · ${item.title}`} text={item.text} />;
        }
      })}
      <Activity activity={activity} />
    </div>
  );
}
