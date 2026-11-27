// Connect a Telegram bot to the sessions on this computer: paste the token from @BotFather, pair
// with the code, then add the bot to a chat and send /link there.
import { CheckIcon, CopyIcon, ExternalLinkIcon, LoaderCircleIcon, SendIcon, UnplugIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "~/lib/utils";
import { desktop, type TelegramStatus } from "~/platform";
import { Button } from "./ui/button";
import { Dialog, DialogDescription, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "./ui/dialog";

export function TelegramMark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex aspect-square shrink-0 items-center justify-center rounded-full bg-[#2AABEE] text-white", className)}>
      <SendIcon className="size-[55%] -translate-x-[6%] translate-y-[4%] -rotate-12" strokeWidth={2.25} />
    </span>
  );
}

export function useTelegram(): TelegramStatus | null {
  const [status, setStatus] = useState<TelegramStatus | null>(null);
  useEffect(() => {
    void desktop().telegram().then(setStatus);
    return desktop().onTelegram(setStatus);
  }, []);
  return status;
}

function Step({ n, done, title, children }: { n: number; done: boolean; title: string; children?: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border text-2xs font-semibold", done ? "border-success bg-success text-white" : "text-muted-foreground")}>
        {done ? <CheckIcon className="size-3" /> : n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pb-4">
        <p className={cn("text-sm font-medium", done && "text-muted-foreground")}>{title}</p>
        {children}
      </div>
    </li>
  );
}

export function TelegramDialog({ open, onOpenChange, status }: { open: boolean; onOpenChange: (open: boolean) => void; status: TelegramStatus | null }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const on = status?.state === "on";
  const paired = (status?.owners.length ?? 0) > 0;
  const bot = status?.bot ?? null;

  const connect = async (value: string | null) => {
    setBusy(true);
    try {
      await desktop().telegramConnect(value);
      setToken("");
    } finally {
      setBusy(false);
    }
  };

  const copy = (text: string) => {
    void desktop().copy(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <TelegramMark className="size-9" />
            <div className="min-w-0">
              <DialogTitle>Telegram</DialogTitle>
              <DialogDescription>Talk to your sessions from Telegram: mention the bot in a group, approve the agent with a tap.</DialogDescription>
            </div>
          </div>
        </DialogHeader>
        <DialogPanel>
          {on ? (
            <div className="mb-4 flex items-center gap-2 rounded-xl border bg-card px-3 py-2 text-sm">
              <span className="size-2 rounded-full bg-success" />
              <span className="min-w-0 flex-1 truncate">
                Connected as <b>@{bot}</b>
              </span>
              <Button size="xs" variant="ghost-muted" onClick={() => bot && void desktop().openUrl(`https://t.me/${bot}`)}>
                Open <ExternalLinkIcon />
              </Button>
            </div>
          ) : null}
          <ol className="flex flex-col">
            <Step n={1} done={on || Boolean(status?.hasToken)} title="Create a bot and paste its token">
              {on ? null : (
                <>
                  <p className="text-xs text-muted-foreground">
                    In Telegram, open{" "}
                    <button type="button" className="text-primary hover:underline" onClick={() => void desktop().openUrl("https://t.me/BotFather")}>
                      @BotFather
                    </button>
                    , send <code className="rounded bg-code px-1">/newbot</code> and copy the token it gives you. The token stays encrypted in your keychain.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="password"
                      value={token}
                      onChange={(event) => setToken(event.target.value)}
                      placeholder={status?.hasToken ? "Saved token · paste a new one to replace it" : "123456789:AA…"}
                      autoComplete="off"
                      spellCheck={false}
                      className="h-8 min-w-0 flex-1 rounded-[var(--control-radius)] border border-input bg-background px-2.5 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <Button size="sm" disabled={busy || status?.state === "starting" || (token.trim() === "" && !status?.hasToken)} onClick={() => void connect(token.trim() === "" ? null : token)}>
                      {busy || status?.state === "starting" ? <LoaderCircleIcon className="animate-spin" /> : null}
                      Connect
                    </Button>
                  </div>
                  {status?.state === "error" && status.error ? <p className="text-xs text-destructive-foreground">{status.error}</p> : null}
                </>
              )}
            </Step>
            <Step n={2} done={on && paired} title="Pair with your Telegram account">
              {on && !paired && status?.pairing ? (
                <>
                  <p className="text-xs text-muted-foreground">Send this to @{bot} in a private chat. Only the owner links chats and answers the agent.</p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 rounded-xl border bg-code px-3 py-2 text-center font-mono text-lg tracking-[0.3em]">/pair {status.pairing}</code>
                    <Button size="icon-sm" variant="outline" onClick={() => copy(`/pair ${status.pairing}`)} title="Copy">
                      {copied ? <CheckIcon /> : <CopyIcon />}
                    </Button>
                  </div>
                  <Button size="sm" className="self-start" onClick={() => bot && void desktop().openUrl(`https://t.me/${bot}`)}>
                    <SendIcon /> Open @{bot}
                  </Button>
                </>
              ) : on && paired ? (
                <p className="text-xs text-muted-foreground">Owner: {status?.owners.join(", ")}</p>
              ) : null}
            </Step>
            <Step n={3} done={on && (status?.chats ?? 0) > 0} title="Add the bot to a chat and send /link">
              {on && paired ? (
                <p className="text-xs text-muted-foreground">
                  {(status?.chats ?? 0) > 0 ? `${status?.chats} chat${status?.chats === 1 ? "" : "s"} follow a session. ` : ""}
                  In a group or a private chat with @{bot}, send <code className="rounded bg-code px-1">/link</code> and pick a session running in this app. Then start a message with “plural” or mention the bot.
                </p>
              ) : null}
            </Step>
          </ol>
          {on || status?.hasToken ? (
            <div className="flex justify-end gap-2 border-t pt-3">
              {on ? (
                <Button size="sm" variant="outline" onClick={() => void desktop().telegramDisconnect()}>
                  <UnplugIcon /> Disconnect
                </Button>
              ) : null}
              <Button size="sm" variant="ghost-destructive" onClick={() => void desktop().telegramForget()}>
                Forget the token
              </Button>
            </div>
          ) : null}
        </DialogPanel>
      </DialogPopup>
    </Dialog>
  );
}
