// Teams in one place: start one or join one with a code when this computer is in none, and when it
// is in one, see who is in it, make an invite code, switch to another team or leave.
import { ArrowRightIcon, CheckIcon, ClipboardIcon, CopyIcon, GlobeIcon, LogOutIcon, PlusIcon, RefreshCwIcon, TicketIcon, UsersRoundIcon, XIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "~/i18n";
import { cn } from "~/lib/utils";
import { desktop, reason, type TeamFailure, type TeamInfo, type TeamMember } from "~/platform";
import { Avatar, orbFor } from "./chat/Timeline";
import { AccountCard } from "./setup/AccountCard";
import { Button } from "./ui/button";
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogPanel, DialogPopup, DialogTitle } from "./ui/dialog";
import { Spinner } from "./ui/spinner";

const DEFAULT_RELAY = "wss://relay.plrl.host";
const MEMBER_NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,31}$/;
const CODE_BODY = /^[2-9a-hjkmnp-z]{10}$/;

export function TeamMark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-black/80 shadow-[inset_0_1px_1px_rgb(255_255_255/45%)]", className)} style={orbFor(`team:${name}`)} aria-hidden>
      {name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

/** A name the engine accepts, made from the computer's user name. */
function memberName(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_.-]/g, "").replace(/^[^A-Za-z0-9]+/, "").slice(0, 32);
}

function nameProblem(name: string): string | null {
  if (name === "") return t("Pick the name teammates see.");
  return MEMBER_NAME.test(name) ? null : t("Use letters, digits, dots, dashes or underscores, and start with a letter or digit.");
}

interface ReadCode {
  code: string;
  relay: string | null;
}

/** An invite code from what was pasted: the code alone, or the whole "plural team join" line. */
function readCode(text: string): ReadCode | { error: string } | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const relay = /--relay[=\s]+(\S+)/.exec(trimmed)?.[1] ?? null;
  if (relay !== null && !/^wss?:\/\/[^\s/]+\/?$/.test(relay)) return { error: t("The relay in that line is not a wss:// address.") };
  const found = /\btm[-\s]?[a-z0-9]{5}[-\s]?[a-z0-9]{5}\b/i.exec(trimmed)?.[0] ?? trimmed.replace(/^plural(-host)?\s+team\s+join\s+/, "").split(/\s+/)[0]!;
  const body = found.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/^tm/, "");
  if (!CODE_BODY.test(body)) return { error: t("Invite codes look like tm-ab3de-fg5hk.") };
  return { code: `tm-${body.slice(0, 5)}-${body.slice(5)}`, relay: relay === null || relay.replace(/\/$/, "") === DEFAULT_RELAY ? null : relay.replace(/\/$/, "") };
}

function relayHost(relay: string | null): string {
  return (relay ?? DEFAULT_RELAY).replace(/^wss?:\/\//, "").replace(/\/$/, "");
}

/** What to tell the person when the engine says no, in their words. */
function problemText(failure: TeamFailure): string {
  switch (failure.problem) {
    case "signin":
      return t("This relay asks you to sign in to your Plural account first.");
    case "bad-code":
      return t("That code does not open a team. Ask for a fresh one.");
    case "name-taken":
      return t("Someone in this team already goes by that name, or this computer is already in it.");
    case "full":
      return t("This team is full. Ask the owner to make room.");
    case "unreachable":
      return t("Could not reach the relay. Check your connection and try again.");
    case "bad-name":
      return t("Use letters, digits, dots, dashes or underscores, and start with a letter or digit.");
    case "owner":
      return t("Only the team owner can do that.");
    case "no-team":
      return t("This computer is not in a team any more.");
    case "not-member":
      return t("The relay no longer lists you in this team. The owner may have removed you, or the relay was reset. Leave the team here and join again with a new code.");
    case "expired":
      return t("Your pass for this team has expired. Ask the owner for a new invite code.");
    default:
      return failure.message;
  }
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: React.ReactNode; error?: string | null; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-xs font-medium text-foreground">
        {label}
      </label>
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-xl bg-background px-3 ring-1 ring-input transition-[box-shadow] duration-200 focus-within:ring-2 focus-within:ring-ring",
          error && "ring-destructive-foreground/60 focus-within:ring-destructive-foreground/60",
        )}
      >
        {children}
      </div>
      {error ? (
        <p id={`${id}-note`} className="text-2xs text-destructive-foreground">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="text-2xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Problem({ failure, onSignedIn }: { failure: TeamFailure; onSignedIn: () => void }) {
  if (failure.problem === "signin") {
    return (
      <div className="join-preview flex flex-col gap-3 rounded-xl bg-foreground/[0.035] p-3 ring-1 ring-foreground/8">
        <p className="text-xs leading-relaxed text-foreground">{problemText(failure)}</p>
        <AccountCard
          account={null}
          onChanged={async () => {
            const { account } = await desktop().engine();
            if (account.linked) onSignedIn();
          }}
        />
      </div>
    );
  }
  return (
    <p role="alert" className="join-chip rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive-foreground">
      {problemText(failure)}
    </p>
  );
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon: typeof TicketIcon }[]; onChange: (value: T) => void }) {
  return (
    <div className="grid grid-cols-2 rounded-xl bg-foreground/[0.06] p-0.5" role="group">
      {options.map((option) => {
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs outline-none transition-[background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:ring-2 focus-visible:ring-ring",
              value === option.value ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

type Done = { kind: "created"; team: string; code: string; relay: string } | { kind: "joined"; team: string };

/** No team yet (or another one): join with a code, or start a team. */
function Start({ open, teams, onDone, onCancel, adding }: { open: boolean; teams: TeamInfo[]; onDone: (done: Done) => void; onCancel: () => void; adding: boolean }) {
  const [mode, setMode] = useState<"join" | "create">("join");
  const [text, setText] = useState("");
  const [fromClipboard, setFromClipboard] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [who, setWho] = useState("");
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<TeamFailure | null>(null);
  const codeField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setText("");
    setTeamName("");
    setTouched({});
    setFailure(null);
    setFromClipboard(false);
    void desktop()
      .whoami()
      .then((me) => setWho((current) => current || memberName(me.name)))
      .catch(() => undefined);
    void desktop()
      .paste()
      .then((clip) => {
        const read = readCode(clip.slice(0, 300));
        if (read !== null && "code" in read) {
          setText(clip.trim());
          setFromClipboard(true);
          setMode("join");
        }
      })
      .catch(() => undefined);
  }, [open]);

  const read = readCode(text);
  const whoError = nameProblem(who);
  const teamError = teamName.trim() === "" ? t("Give the team a name.") : teamName.trim().length > 60 ? t("Keep it to 60 characters.") : null;
  const ready = mode === "join" ? read !== null && "code" in read && whoError === null : teamError === null && whoError === null;

  const submit = async () => {
    setTouched({ code: true, team: true, who: true });
    if (!ready || busy) return;
    setBusy(true);
    setFailure(null);
    try {
      if (mode === "join" && read !== null && "code" in read) {
        const result = await desktop().teamJoin(read.code, who, read.relay);
        if (!result.ok) return setFailure(result);
        const name = /joined (.+?) as /.exec(result.message)?.[1] ?? "";
        onDone({ kind: "joined", team: name });
      } else {
        const result = await desktop().teamCreate(teamName.trim(), who);
        if (!result.ok) return setFailure(result);
        onDone({ kind: "created", team: result.team, code: result.code, relay: result.relay });
      }
    } catch (error) {
      setFailure({ ok: false, problem: "other", message: reason(error) });
    } finally {
      setBusy(false);
    }
  };

  const others = teams.filter((team) => !team.current);
  return (
    <>
      <DialogHeader>
        <DialogTitle>{adding ? t("Another team") : t("Work with a team")}</DialogTitle>
        <DialogDescription>{t("Teammates see each other's sessions, join them, and let their agents ask each other for help.")}</DialogDescription>
      </DialogHeader>
      <DialogPanel className="flex flex-col gap-4">
        <Segmented
          value={mode}
          onChange={(next) => {
            setMode(next);
            setFailure(null);
          }}
          options={[
            { value: "join", label: t("Join with a code"), icon: TicketIcon },
            { value: "create", label: t("Create a team"), icon: PlusIcon },
          ]}
        />
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {mode === "join" ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between">
                <label htmlFor="team-code" className="text-xs font-medium text-foreground">
                  {t("Invite code")}
                </label>
                {fromClipboard ? (
                  <span className="join-chip inline-flex items-center gap-1 text-2xs text-muted-foreground">
                    <ClipboardIcon className="size-3" /> {t("From your clipboard")}
                  </span>
                ) : null}
              </div>
              <div
                className={cn(
                  "relative flex items-center rounded-xl bg-background ring-1 ring-input transition-[box-shadow] duration-200 focus-within:ring-2 focus-within:ring-ring",
                  touched.code && read !== null && "error" in read && "ring-destructive-foreground/60 focus-within:ring-destructive-foreground/60",
                )}
              >
                <input
                  id="team-code"
                  ref={codeField}
                  autoFocus
                  spellCheck={false}
                  autoComplete="off"
                  value={text}
                  aria-invalid={touched.code && read !== null && "error" in read}
                  aria-describedby="team-code-note"
                  onChange={(event) => {
                    setText(event.target.value);
                    setFromClipboard(false);
                    setFailure(null);
                  }}
                  onBlur={() => setTouched((current) => ({ ...current, code: true }))}
                  placeholder="tm-ab3de-fg5hk"
                  className="h-10 min-w-0 flex-1 bg-transparent px-3 pe-9 font-mono text-sm tracking-wide text-foreground outline-none placeholder:text-placeholder"
                />
                {text ? (
                  <button
                    type="button"
                    aria-label={t("Clear")}
                    onClick={() => {
                      setText("");
                      setFromClipboard(false);
                      codeField.current?.focus();
                    }}
                    className="absolute end-2 rounded-md p-1 text-muted-foreground transition hover:bg-accent hover:text-foreground"
                  >
                    <XIcon className="size-3.5" />
                  </button>
                ) : null}
              </div>
              {touched.code && read !== null && "error" in read ? (
                <p id="team-code-note" className="text-2xs text-destructive-foreground">
                  {read.error}
                </p>
              ) : read !== null && "code" in read ? (
                <p id="team-code-note" className="join-chip flex items-center gap-1.5 text-2xs text-muted-foreground">
                  <CheckIcon className="size-3 text-success" />
                  <span className="font-mono text-foreground/80">{read.code}</span>
                  <span>·</span>
                  <GlobeIcon className="size-3" />
                  <span className="truncate">{t("Through {host}", { host: relayHost(read.relay) })}</span>
                </p>
              ) : (
                <p id="team-code-note" className="text-2xs text-muted-foreground">
                  {t("Paste the code, or the whole “plural team join” line a teammate sent.")}
                </p>
              )}
            </div>
          ) : (
            <>
              <Field id="team-name" label={t("Team name")} error={touched.team ? teamError : null}>
                <TeamMark name={teamName || "?"} className={cn("transition-opacity", teamName.trim() === "" && "opacity-40")} />
                <input
                  id="team-name"
                  autoFocus
                  value={teamName}
                  maxLength={60}
                  aria-invalid={Boolean(touched.team && teamError)}
                  aria-describedby="team-name-note"
                  onChange={(event) => {
                    setTeamName(event.target.value);
                    setFailure(null);
                  }}
                  onBlur={() => setTouched((current) => ({ ...current, team: true }))}
                  placeholder={t("For example, Payments squad")}
                  className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-placeholder"
                />
              </Field>
            </>
          )}

          <Field id="team-who" label={t("Your name in the team")} error={touched.who ? whoError : null} hint={t("Letters, digits, dots, dashes or underscores.")}>
            <Avatar name={who || "?"} className="size-5" />
            <input
              id="team-who"
              value={who}
              maxLength={32}
              spellCheck={false}
              aria-invalid={Boolean(touched.who && whoError)}
              aria-describedby="team-who-note"
              onChange={(event) => {
                setWho(event.target.value);
                setTouched((current) => ({ ...current, who: true }));
                setFailure(null);
              }}
              placeholder={t("How teammates see you")}
              className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-placeholder"
            />
          </Field>
          <button type="submit" hidden aria-hidden tabIndex={-1} />
        </form>

        {failure !== null ? <Problem failure={failure} onSignedIn={() => setFailure(null)} /> : null}

        {!adding && others.length > 0 ? <OtherTeams teams={others} title={t("Or go back to one of your teams")} onSwitched={() => onDone({ kind: "joined", team: "" })} /> : null}
      </DialogPanel>
      <DialogFooter>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          {adding ? t("Back") : t("Cancel")}
        </Button>
        <Button disabled={busy || (Object.keys(touched).length > 0 && !ready)} onClick={() => void submit()} className="group min-w-32">
          {busy ? <Spinner size="sm" /> : null}
          {busy ? (mode === "join" ? t("Joining…") : t("Creating…")) : mode === "join" ? t("Join team") : t("Create team")}
          {busy ? null : <ArrowRightIcon className="transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5" />}
        </Button>
      </DialogFooter>
    </>
  );
}

function OtherTeams({ teams, title, onSwitched }: { teams: TeamInfo[]; title: string; onSwitched: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-xs font-medium text-foreground">{title}</h3>
      {teams.map((team) => (
        <div key={team.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition hover:bg-accent/50">
          <TeamMark name={team.name} />
          <span className="min-w-0 flex-1 truncate text-sm">
            {team.name} <span className="text-2xs text-muted-foreground">{t("as {name}", { name: team.as })}</span>
          </span>
          <Button
            size="xs"
            variant="outline"
            disabled={busy !== null}
            onClick={async () => {
              setBusy(team.id);
              setError(null);
              const result = await desktop().useTeam(team.id);
              setBusy(null);
              if (result.ok) onSwitched();
              else setError(result.message);
            }}
          >
            {busy === team.id ? <Spinner size="xs" /> : null}
            {t("Switch")}
          </Button>
        </div>
      ))}
      {error ? <p className="text-2xs text-destructive-foreground">{error}</p> : null}
    </section>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <Button
      size="xs"
      variant="ghost"
      aria-label={label}
      onClick={() => {
        void desktop().copy(text);
        setCopied(true);
      }}
    >
      {copied ? <CheckIcon className="text-success" /> : <CopyIcon />}
      {copied ? t("Copied") : t("Copy")}
    </Button>
  );
}

type Invite = { code: string; command: string; permanent: boolean };

function InviteCard({ invite }: { invite: Invite }) {
  return (
    <div className="join-preview flex flex-col gap-2 rounded-xl bg-foreground/[0.035] p-3 ring-1 ring-foreground/8">
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate font-mono text-base font-semibold tracking-[0.08em] text-foreground select-all">{invite.code}</code>
        <CopyButton text={invite.code} label={t("Copy the invite code")} />
      </div>
      <p className="text-2xs leading-relaxed text-muted-foreground">
        {invite.permanent ? t("Reusable and does not expire. Anyone with it can join, so send it only to your team.") : t("Anyone with it can join, so send it only to your team.")}
      </p>
      <div className="flex items-center gap-2 rounded-lg bg-background/60 px-2 py-1 ring-1 ring-foreground/6">
        <code className="min-w-0 flex-1 truncate font-mono text-3xs text-muted-foreground">{invite.command}</code>
        <CopyButton text={invite.command} label={t("Copy the terminal line")} />
      </div>
    </div>
  );
}

function MemberRow({ member, me }: { member: TeamMember; me: boolean }) {
  return (
    <li className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
      <Avatar name={member.name} className="size-6" />
      <span className="min-w-0 flex-1 truncate text-sm text-foreground">
        {member.name}
        {me ? <span className="ms-1.5 text-2xs text-muted-foreground">{t("you")}</span> : null}
      </span>
      {member.role === "owner" ? <span className="shrink-0 rounded-full bg-primary/12 px-2 py-px text-3xs font-medium text-primary">{t("Owner")}</span> : <span className="shrink-0 rounded-full bg-foreground/[0.06] px-2 py-px text-3xs text-muted-foreground">{t("Member")}</span>}
    </li>
  );
}

function MembersSkeleton() {
  return (
    <ul className="flex flex-col gap-1" aria-busy aria-label={t("Loading members")}>
      {[0.7, 0.5].map((width, index) => (
        <li key={index} className="flex items-center gap-2.5 px-2 py-1.5">
          <span className="size-6 shrink-0 animate-pulse rounded-full bg-foreground/[0.07]" />
          <span className="h-2.5 animate-pulse rounded-full bg-foreground/[0.07]" style={{ width: `${width * 10}rem` }} />
        </li>
      ))}
    </ul>
  );
}

/** In a team: who is in it, an invite code, the other teams, and the way out. */
function InTeam({ team, teams, done, onChanged, onAdd, onClose }: { team: TeamInfo; teams: TeamInfo[]; done: Done | null; onChanged: () => void; onAdd: () => void; onClose: () => void }) {
  const [members, setMembers] = useState<TeamMember[] | TeamFailure | null>(null);
  const [invite, setInvite] = useState<Invite | TeamFailure | "busy" | null>(done?.kind === "created" ? { code: done.code, command: `plural team join ${done.code}${done.relay && done.relay !== DEFAULT_RELAY ? ` --relay ${done.relay}` : ""}`, permanent: true } : null);
  const [leaving, setLeaving] = useState(false);

  const loadMembers = useCallback(() => {
    setMembers(null);
    void desktop()
      .teamMembers()
      .then((result) => setMembers(result.ok ? result.members : result))
      .catch((error: unknown) => setMembers({ ok: false, problem: "other", message: reason(error) }));
  }, []);
  useEffect(loadMembers, [loadMembers, team.id]);

  const makeInvite = async () => {
    setInvite("busy");
    try {
      const result = await desktop().teamInvite();
      setInvite(result.ok ? { code: result.code, command: result.command, permanent: result.permanent } : result);
    } catch (error) {
      setInvite({ ok: false, problem: "other", message: reason(error) });
    }
  };

  const owner = team.role === "owner";
  const ownerName = Array.isArray(members) ? (members.find((member) => member.role === "owner")?.name ?? null) : null;
  const others = teams.filter((item) => !item.current);
  return (
    <>
      <DialogHeader className="flex-row items-center gap-3.5">
        <TeamMark name={team.name} className="size-11 rounded-xl text-lg" />
        <div className="min-w-0 flex-1">
          <DialogTitle className="truncate text-lg">{team.name}</DialogTitle>
          <DialogDescription className="flex min-w-0 items-center gap-1.5 text-xs">
            <span className="truncate">{t("You are {name}", { name: team.as })}</span>
            <span aria-hidden>·</span>
            <span className="shrink-0">{owner ? t("Owner") : t("Member")}</span>
            {team.relay && team.relay !== DEFAULT_RELAY ? (
              <>
                <span aria-hidden>·</span>
                <span className="truncate font-mono text-3xs">{relayHost(team.relay)}</span>
              </>
            ) : null}
          </DialogDescription>
        </div>
      </DialogHeader>
      <DialogPanel className="flex flex-col gap-5">
        {done !== null ? (
          <p role="status" className="join-chip flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-xs text-foreground">
            <CheckIcon className="size-3.5 shrink-0 text-success" />
            {done.kind === "created" ? t("Your team is ready. Send this code to your teammates.") : t("You are in. New sessions you start show to this team.")}
          </p>
        ) : null}

        <section className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2">
            <UsersRoundIcon className="size-3.5 text-muted-foreground" />
            <h3 className="flex-1 text-xs font-medium text-foreground">
              {t("Members")}
              {Array.isArray(members) ? <span className="ms-1.5 font-normal text-muted-foreground tabular-nums">{members.length}</span> : null}
            </h3>
            {members !== null && !Array.isArray(members) ? (
              <Button size="xs" variant="ghost-muted" onClick={loadMembers}>
                <RefreshCwIcon /> {t("Try again")}
              </Button>
            ) : null}
          </div>
          {members === null ? (
            <MembersSkeleton />
          ) : Array.isArray(members) ? (
            <ul className="flex flex-col">
              {members.map((member) => (
                <MemberRow key={member.name} member={member} me={member.name === team.as} />
              ))}
              {members.length === 1 ? <li className="px-2 pt-1 text-2xs text-muted-foreground">{t("Just you so far. Invite someone below.")}</li> : null}
            </ul>
          ) : (
            <p className="px-2 text-2xs text-destructive-foreground">{problemText(members)}</p>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <TicketIcon className="size-3.5 text-muted-foreground" />
            <h3 className="flex-1 text-xs font-medium text-foreground">{t("Invite teammates")}</h3>
          </div>
          {invite !== null && typeof invite === "object" && "code" in invite ? (
            <InviteCard invite={invite} />
          ) : !owner ? (
            <p className="text-2xs leading-relaxed text-muted-foreground">
              {ownerName ? t("Only the owner, {name}, can make invite codes. Ask them for one to bring someone in.", { name: ownerName }) : t("Only the team owner can make invite codes. Ask them for one to bring someone in.")}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-2xs leading-relaxed text-muted-foreground">{t("Make a code and send it. They paste it in Plural, under Work with a team.")}</p>
              <Button size="sm" variant="outline" className="self-start" disabled={invite === "busy"} onClick={() => void makeInvite()}>
                {invite === "busy" ? <Spinner size="sm" /> : <TicketIcon />}
                {invite === "busy" ? t("Making a code…") : t("Make an invite code")}
              </Button>
              {invite !== null && invite !== "busy" && !("code" in invite) ? <p className="text-2xs text-destructive-foreground">{problemText(invite)}</p> : null}
            </div>
          )}
        </section>

        {others.length > 0 ? <OtherTeams teams={others} title={t("Your other teams")} onSwitched={onChanged} /> : null}
        <Button size="sm" variant="ghost-muted" className="-ms-2 self-start" onClick={onAdd}>
          <PlusIcon /> {t("Join or create another")}
        </Button>
      </DialogPanel>
      <DialogFooter className="flex-row items-center justify-between gap-2 sm:justify-between">
        <Button variant="ghost-destructive" className="min-w-0" onClick={() => setLeaving(true)}>
          <LogOutIcon /> <span className="truncate">{t("Leave team")}</span>
        </Button>
        <Button className="shrink-0" onClick={onClose}>
          {t("Done")}
        </Button>
      </DialogFooter>
      <LeaveDialog open={leaving} team={team} owner={owner} onOpenChange={setLeaving} onLeft={onChanged} />
    </>
  );
}

function LeaveDialog({ open, team, owner, onOpenChange, onLeft }: { open: boolean; team: TeamInfo; owner: boolean; onOpenChange: (open: boolean) => void; onLeft: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<TeamFailure | null>(null);
  useEffect(() => {
    if (open) setFailure(null);
  }, [open]);
  const cannot = owner || failure?.problem === "owner";
  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogPopup className="max-w-sm" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{cannot ? t("You own {team}", { team: team.name }) : t("Leave {team}?", { team: team.name })}</DialogTitle>
          <DialogDescription>
            {cannot
              ? t("A team cannot go on without its owner, so you cannot leave it. To end it for everyone, run “plural team disband” in a terminal.")
              : t("Its sessions stop showing here, and yours stop showing to it. To come back, you need an invite code from the owner.")}
          </DialogDescription>
        </DialogHeader>
        {failure !== null && !cannot ? (
          <DialogPanel>
            <p role="alert" className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive-foreground">
              {problemText(failure)}
            </p>
          </DialogPanel>
        ) : null}
        <DialogFooter>
          {cannot ? (
            <Button onClick={() => onOpenChange(false)}>{t("Got it")}</Button>
          ) : (
            <>
              <Button variant="ghost" disabled={busy} onClick={() => onOpenChange(false)}>
                {t("Stay")}
              </Button>
              <Button
                variant="destructive"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const result = await desktop().teamLeave();
                    if (!result.ok) return setFailure(result);
                    onOpenChange(false);
                    onLeft();
                  } catch (error) {
                    setFailure({ ok: false, problem: "other", message: reason(error) });
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? <Spinner size="sm" /> : <LogOutIcon />} {t("Leave team")}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}

export function TeamDialog({ open, onOpenChange, teams, onChanged }: { open: boolean; onOpenChange: (open: boolean) => void; teams: TeamInfo[]; onChanged: () => Promise<TeamInfo[]> | void }) {
  const current = teams.find((team) => team.current) ?? null;
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  useEffect(() => {
    if (open) {
      setAdding(false);
      setDone(null);
    }
  }, [open]);

  const changed = async (next: Done | null) => {
    setDone(next);
    setAdding(false);
    await onChanged();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-md">
        {current !== null && !adding ? (
          <InTeam key={current.id} team={current} teams={teams} done={done} onChanged={() => void changed(null)} onAdd={() => setAdding(true)} onClose={() => onOpenChange(false)} />
        ) : (
          <Start
            open={open}
            teams={teams}
            adding={adding}
            onDone={(next) => void changed(next.kind === "joined" && next.team === "" ? null : next)}
            onCancel={() => (adding ? setAdding(false) : onOpenChange(false))}
          />
        )}
      </DialogPopup>
    </Dialog>
  );
}
