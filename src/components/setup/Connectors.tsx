// Chat apps a session can be reached from. Telegram works today; the others are on the way.
import { siDiscord, siTelegram } from "simple-icons";
import { useState } from "react";
import { cn } from "~/lib/utils";
import type { TelegramStatus } from "~/platform";
import { TelegramDialog } from "../TelegramDialog";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";

function SlackMark({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} aria-hidden>
      <path fill="#E01E5A" d="M5.04 15.17a2.52 2.52 0 1 1-2.52-2.52h2.52v2.52zm1.27 0a2.52 2.52 0 1 1 5.04 0v6.31a2.52 2.52 0 1 1-5.04 0v-6.31z" />
      <path fill="#36C5F0" d="M8.83 5.04a2.52 2.52 0 1 1 2.52-2.52v2.52H8.83zm0 1.27a2.52 2.52 0 1 1 0 5.04H2.52a2.52 2.52 0 1 1 0-5.04h6.31z" />
      <path fill="#2EB67D" d="M18.96 8.83a2.52 2.52 0 1 1 2.52 2.52h-2.52V8.83zm-1.27 0a2.52 2.52 0 1 1-5.04 0V2.52a2.52 2.52 0 1 1 5.04 0v6.31z" />
      <path fill="#ECB22E" d="M15.17 18.96a2.52 2.52 0 1 1-2.52 2.52v-2.52h2.52zm0-1.27a2.52 2.52 0 1 1 0-5.04h6.31a2.52 2.52 0 1 1 0 5.04h-6.31z" />
    </svg>
  );
}

function Mark({ path, colour, size }: { path: string; colour: string; size: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size * 0.58} height={size * 0.58} fill={colour} aria-hidden>
      <path d={path} />
    </svg>
  );
}

function Tile({ size, children }: { size: number; children: React.ReactNode }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-[22%] bg-white ring-1 ring-black/5 dark:ring-white/10" style={{ width: size, height: size }}>
      {children}
    </span>
  );
}

export function telegramSummary(status: TelegramStatus | null): { label: string; tone: "success" | "warning" | "error" | "secondary" } {
  if (status === null || status.state === "off") return { label: status?.hasToken ? "Off" : "Not connected", tone: "secondary" };
  if (status.state === "starting") return { label: "Starting…", tone: "warning" };
  if (status.state === "error") return { label: "Problem", tone: "error" };
  if (status.owners.length === 0) return { label: "Waiting to pair", tone: "warning" };
  return { label: `@${status.bot}`, tone: "success" };
}

export function Connectors({ telegram }: { telegram: TelegramStatus | null }) {
  const [open, setOpen] = useState(false);
  const summary = telegramSummary(telegram);
  const rows = [
    {
      id: "telegram",
      name: "Telegram",
      about: "Mention the bot in a group to prompt a session; approve the agent with a tap.",
      mark: (
        <Tile size={40}>
          <Mark path={siTelegram.path} colour={`#${siTelegram.hex}`} size={40} />
        </Tile>
      ),
      action: (
        <Button size="sm" variant={telegram?.state === "on" ? "outline" : "default"} onClick={() => setOpen(true)}>
          {telegram?.state === "on" ? "Manage" : "Connect"}
        </Button>
      ),
      badge: <Badge variant={summary.tone} size="sm">{summary.label}</Badge>,
    },
    {
      id: "slack",
      name: "Slack",
      about: "Threads that follow a session, in your workspace.",
      mark: (
        <Tile size={40}>
          <SlackMark size={40} />
        </Tile>
      ),
      action: null,
      badge: <Badge variant="outline" size="sm">Soon</Badge>,
    },
    {
      id: "discord",
      name: "Discord",
      about: "A channel per session for open-source teams.",
      mark: (
        <Tile size={40}>
          <Mark path={siDiscord.path} colour={`#${siDiscord.hex}`} size={40} />
        </Tile>
      ),
      action: null,
      badge: <Badge variant="outline" size="sm">Soon</Badge>,
    },
  ];
  return (
    <>
      <div className="flex flex-col divide-y overflow-hidden rounded-2xl border bg-card">
        {rows.map((row) => (
          <div key={row.id} className={cn("flex items-center gap-3 p-4", row.action === null && "opacity-70")}>
            {row.mark}
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-sm font-medium">
                {row.name} {row.badge}
              </p>
              <p className="text-xs text-muted-foreground">{row.about}</p>
            </div>
            {row.action}
          </div>
        ))}
      </div>
      <TelegramDialog open={open} onOpenChange={setOpen} status={telegram} />
    </>
  );
}
