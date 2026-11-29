// Every session at a glance: what each agent does, and what waits for this person, answerable
// from the card. Data comes from state/mission.ts.
import { displayName, type ApprovalView, type Participant, type QuestionView } from "@plural/client";
import { CircleHelpIcon, FolderIcon, FolderPlusIcon, LinkIcon, MessageSquareIcon, ShieldAlertIcon, XIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { t } from "~/i18n";
import { cn } from "~/lib/utils";
import { ago } from "~/platform";
import { respond, useMission, waitingCount, type Card, type Status } from "~/state/mission";
import { Avatar } from "./chat/Timeline";
import { LogoMark } from "./LogoMark";
import { Button } from "./ui/button";
import { Kbd } from "./ui/kbd";
import { Spinner } from "./ui/spinner";
import "./mission.css";

const ORDER: Record<Status, number> = { approval: 0, question: 1, running: 2, connecting: 3, idle: 4, offline: 5 };

export function sortCards(cards: Card[]): Card[] {
  return [...cards].sort((a, b) => ORDER[a.status] - ORDER[b.status] || b.lastActivity - a.lastActivity);
}

export function MissionControl({
  mac,
  onClose,
  onOpen,
  onOpenFolder,
  onJoin,
  onQuickPrompt,
}: {
  mac: boolean;
  onClose: () => void;
  onOpen: (card: Card) => void;
  onOpenFolder: () => void;
  onJoin: () => void;
  onQuickPrompt: () => void;
}) {
  const cards = sortCards(useMission());
  const waiting = waitingCount(cards);
  const running = cards.filter((card) => card.status === "running").length;
  // The times on the cards move on by themselves.
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((value) => value + 1), 30_000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose]);

  return (
    <section aria-label={t("Mission control")} className="mission-in absolute inset-0 z-20 flex flex-col bg-background">
      <header className="drag-region flex h-(--workspace-topbar-height) shrink-0 items-center gap-3 border-b px-4">
        <h1 className="text-sm font-semibold tracking-tight">{t("Mission control")}</h1>
        <p className="min-w-0 truncate text-xs text-muted-foreground tabular-nums">
          {cards.length === 0
            ? ""
            : [
                waiting > 0 ? t("{count} waiting for you", { count: String(waiting) }) : t("Nothing waiting for you"),
                running > 0 ? t("{count} running", { count: String(running) }) : null,
              ]
                .filter(Boolean)
                .join(" · ")}
        </p>
        <div className="no-drag ms-auto flex items-center gap-1">
          <Button size="xs" variant="ghost-muted" onClick={onQuickPrompt}>
            <MessageSquareIcon /> {t("Quick prompt")}
            <Kbd className="ms-1">⌥Space</Kbd>
          </Button>
          <Button size="icon-sm" variant="ghost" title={`${t("Close")} (Esc)`} aria-label={t("Close")} onClick={onClose}>
            <XIcon />
          </Button>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {cards.length === 0 ? (
          <Empty onOpenFolder={onOpenFolder} onJoin={onJoin} />
        ) : (
          <div className={cn("mx-auto grid max-w-[90rem] grid-cols-[repeat(auto-fill,minmax(min(100%,17.5rem),1fr))] gap-3 p-4", mac && "pb-6")}>
            {cards.map((card, index) => (
              <SessionCard key={card.room} card={card} index={index} onOpen={() => onOpen(card)} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Empty({ onOpenFolder, onJoin }: { onOpenFolder: () => void; onJoin: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <LogoMark className="size-9 text-muted-foreground/60" />
      <div className="space-y-1">
        <p className="text-sm font-medium">{t("No sessions running")}</p>
        <p className="max-w-[38ch] text-xs leading-relaxed text-muted-foreground">{t("Sessions you host or join show up here, with what each agent is doing and what waits for you.")}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" onClick={onOpenFolder}>
          <FolderPlusIcon /> {t("Open a project folder")}
        </Button>
        <Button size="sm" variant="outline" onClick={onJoin}>
          <LinkIcon /> {t("Join with a link")}
        </Button>
      </div>
    </div>
  );
}

const STATUS: Record<Status, { label: string; dot: string }> = {
  approval: { label: "Needs your approval", dot: "bg-warning" },
  question: { label: "Has a question", dot: "bg-info" },
  running: { label: "Running", dot: "bg-success" },
  connecting: { label: "Connecting", dot: "bg-muted-foreground/50" },
  idle: { label: "Idle", dot: "bg-muted-foreground/40" },
  offline: { label: "Offline", dot: "bg-transparent ring-1 ring-inset ring-muted-foreground/50" },
};

function SessionCard({ card, index, onOpen }: { card: Card; index: number; onOpen: () => void }) {
  const status = STATUS[card.status];
  const needsYou = card.status === "approval" || card.status === "question";
  const when = ago(new Date(card.lastActivity).toISOString());
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) {
          event.preventDefault();
          onOpen();
        }
      }}
      style={{ animationDelay: `${Math.min(index, 8) * 30}ms` }}
      className={cn(
        "mission-card group flex min-h-44 cursor-pointer flex-col gap-3 rounded-xl bg-card/60 p-3.5 text-left ring-1 ring-foreground/8 transition-[background-color,box-shadow,translate] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] outline-none hover:-translate-y-px hover:bg-card hover:ring-foreground/14 focus-visible:ring-2 focus-visible:ring-ring",
        needsYou && "ring-warning/30 hover:ring-warning/45",
        card.status === "question" && "ring-info/30 hover:ring-info/45",
        card.status === "offline" && "opacity-70",
      )}
    >
      <div className="flex items-center gap-2 text-2xs">
        <span className={cn("size-1.5 shrink-0 rounded-full", status.dot, card.status === "running" && "mission-pulse")} />
        <span className={cn("font-medium", needsYou ? "text-foreground" : "text-muted-foreground")}>{t(status.label)}</span>
        <span className="ms-auto text-muted-foreground tabular-nums">{when === "now" ? t("just now") : t("{time} ago", { time: when })}</span>
      </div>

      <div className="min-w-0 space-y-1">
        <h2 className="line-clamp-2 text-sm font-medium leading-snug text-balance">{card.title}</h2>
        <p className="flex min-w-0 items-center gap-1.5 text-2xs text-muted-foreground">
          {card.kind === "hosted" ? <FolderIcon className="size-3 shrink-0" /> : <Avatar name={card.place || card.room} className="size-3" />}
          <span className="truncate">{card.kind === "hosted" ? card.place : card.place ? t("Hosted by {name}", { name: card.place }) : t("Joined session")}</span>
        </p>
      </div>

      {card.approvals.length > 0 ? (
        <ApprovalBlock room={card.room} approval={card.approvals[0]!} more={card.approvals.length - 1} />
      ) : card.questions.length > 0 ? (
        <QuestionBlock question={card.questions[0]!} more={card.questions.length - 1} onOpen={onOpen} />
      ) : card.doing !== null ? (
        <p className="flex min-w-0 items-center gap-2 rounded-lg bg-foreground/[0.04] px-2.5 py-2 text-xs text-foreground/85">
          <Spinner size="xs" tone="muted" />
          <span className="truncate">{t(card.doing.text, { thing: card.doing.thing })}</span>
        </p>
      ) : card.waitingOnHost > 0 ? (
        <p className="rounded-lg bg-foreground/[0.035] px-2.5 py-2 text-xs text-muted-foreground">{t("Waiting for the host to approve")}</p>
      ) : card.status === "idle" ? (
        card.lastPrompt ? (
          <div className="min-w-0 space-y-0.5">
            <p className="text-2xs text-muted-foreground/80">{t("Last prompt")}</p>
            <p className="line-clamp-2 text-xs leading-relaxed text-foreground/75">{card.lastPrompt}</p>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-muted-foreground">{t("Ready for the first prompt")}</p>
        )
      ) : null}

      <div className="mt-auto flex items-center gap-3">
        <People people={card.people} />
        {card.context !== null && card.context >= 0.01 ? <ContextMeter share={card.context} /> : null}
      </div>
    </article>
  );
}

function ApprovalBlock({ room, approval, more }: { room: string; approval: ApprovalView; more: number }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const answer = (decision: "once" | "reject" | "read") => {
    setBusy(true);
    setFailed(false);
    respond(room, approval.id, decision).catch(() => {
      setFailed(true);
      setBusy(false);
    });
  };
  const subject = approval.folder ? approval.folder.folder : approval.call.subject.split("\n")[0];
  return (
    <div className="space-y-2 rounded-lg bg-warning/[0.07] p-2.5 ring-1 ring-warning/20" onClick={(event) => event.stopPropagation()}>
      <p className="flex items-center gap-1.5 text-2xs font-medium text-warning-foreground">
        <ShieldAlertIcon className="size-3.5" />
        {approval.folder ? t("Wants to open a folder") : t("Wants to use {tool}", { tool: displayName(approval.call.name) })}
        {more > 0 ? <span className="ms-auto font-normal text-muted-foreground">{t("+{count} more", { count: String(more) })}</span> : null}
      </p>
      {subject ? <p className="line-clamp-2 break-all font-mono text-2xs leading-relaxed text-foreground/90">{subject}</p> : null}
      <div className="flex items-center gap-1.5">
        <Button size="xs" disabled={busy} onClick={() => answer(approval.folder ? "read" : "once")}>
          {busy ? <Spinner size="xs" /> : null}
          {approval.folder ? t("Allow reading") : t("Allow once")}
        </Button>
        <Button size="xs" variant="ghost-muted" disabled={busy} onClick={() => answer("reject")}>
          {t("Reject")}
        </Button>
        {failed ? <span className="text-2xs text-destructive-foreground">{t("Could not send. Try again.")}</span> : null}
      </div>
    </div>
  );
}

function QuestionBlock({ question, more, onOpen }: { question: QuestionView; more: number; onOpen: () => void }) {
  return (
    <div className="space-y-2 rounded-lg bg-info/[0.07] p-2.5 ring-1 ring-info/20">
      <p className="flex items-center gap-1.5 text-2xs font-medium text-info-foreground">
        <CircleHelpIcon className="size-3.5" />
        {t("The agent asks")}
        {more > 0 ? <span className="ms-auto font-normal text-muted-foreground">{t("+{count} more", { count: String(more) })}</span> : null}
      </p>
      <p className="line-clamp-2 text-xs leading-relaxed text-foreground/90">{question.items[0].question}</p>
      <Button
        size="xs"
        variant="outline"
        onClick={(event) => {
          event.stopPropagation();
          onOpen();
        }}
      >
        {t("Answer")}
      </Button>
    </div>
  );
}

function People({ people }: { people: Participant[] }) {
  const shown = people.slice(0, 4);
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      <div className="flex -space-x-1.5">
        {shown.map((person) => (
          <span key={person.id} className={cn("rounded-full ring-2 ring-card", !person.connected && "opacity-40 grayscale")} title={`${person.name}${person.connected ? "" : ` (${t("away")})`}`}>
            <Avatar name={person.name} className="size-5" />
          </span>
        ))}
      </div>
      <span className="truncate text-2xs text-muted-foreground tabular-nums">
        {people.length === 1 ? people[0]!.name : people.length > 1 ? t("{count} people", { count: String(people.length) }) : ""}
      </span>
    </div>
  );
}

function ContextMeter({ share }: { share: number }) {
  const percent = Math.min(100, Math.round(share * 100));
  return (
    <span className="ms-auto flex items-center gap-1.5 text-2xs text-muted-foreground tabular-nums" title={t("Context used")}>
      <span className="h-1 w-10 overflow-hidden rounded-full bg-foreground/10">
        <span className={cn("block h-full rounded-full", percent >= 80 ? "bg-warning" : "bg-foreground/45")} style={{ width: `${Math.max(percent, 3)}%` }} />
      </span>
      {percent}%
    </span>
  );
}
