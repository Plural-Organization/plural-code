// Sign in with the Plural account: the app asks for a code, the browser opens Plural's sign-in
// (Google), the person checks the code there, and the app hears back on its own.
import { CheckCircle2Icon, ExternalLinkIcon, LogOutIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { desktop, type Account, type LoginEvent } from "~/platform";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09A6.6 6.6 0 0 1 5.49 12c0-.73.13-1.43.35-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.78.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}

export function AccountCard({ account, onChanged }: { account: Account | null; onChanged: () => Promise<void> }) {
  const [waiting, setWaiting] = useState<LoginEvent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      desktop().onLogin((event) => {
        if (event.error) {
          setWaiting(null);
          setError(event.error);
        } else if (event.email) {
          setWaiting(null);
          void onChanged();
        } else {
          setWaiting(event);
        }
      }),
    [onChanged],
  );

  if (account?.linked) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border bg-card p-4">
        <span className="flex size-10 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{(account.email ?? "?").slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <CheckCircle2Icon className="size-4 text-success" /> Signed in
          </p>
          <p className="truncate text-xs text-muted-foreground">{account.email}</p>
        </div>
        <Button
          size="sm"
          variant="ghost-muted"
          onClick={async () => {
            await desktop().logout();
            await onChanged();
          }}
        >
          <LogOutIcon /> Sign out
        </Button>
      </div>
    );
  }

  if (waiting !== null) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border bg-card p-6 text-center">
        <Spinner size="lg" tone="muted" />
        <div>
          <p className="text-sm font-medium">Finish in your browser</p>
          <p className="text-xs text-muted-foreground">Sign in with Google, then check that the page shows this code.</p>
        </div>
        {waiting.code ? <code className="rounded-xl border bg-code px-4 py-2 font-mono text-2xl font-semibold tracking-[0.25em]">{waiting.code}</code> : null}
        <div className="flex gap-2">
          {waiting.url ? (
            <Button size="sm" variant="outline" onClick={() => void desktop().openUrl(waiting.url!)}>
              <ExternalLinkIcon /> Open the page again
            </Button>
          ) : null}
          <Button
            size="sm"
            variant="ghost-muted"
            onClick={() => {
              void desktop().loginCancel();
              setWaiting(null);
            }}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        size="lg"
        variant="outline"
        className="h-11 w-full justify-center gap-2.5 rounded-xl text-sm"
        onClick={() => {
          setError(null);
          setWaiting({});
          void desktop().login();
        }}
      >
        <GoogleMark /> Continue with Google
      </Button>
      <p className="text-center text-2xs text-muted-foreground">Your Plural account links this computer, so your team and relay know it is you.</p>
      {error !== null ? <p className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive-foreground">{error}</p> : null}
    </div>
  );
}
