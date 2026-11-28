// The prompt box: T3 Code's composer surface (https://github.com/pingdotgg/t3code, MIT License)
// around Plural's input, with / commands and @ mentions from @plural/client.
import { preferences } from "~/state/preferences";
import { mentionCompletions, mentionNote, type Mentionable, type Role } from "@plural/client";
import { ArrowUpIcon, SquareIcon } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { suggestions, type CommandHint } from "~/lib/commands";
import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { ComposerSurface } from "./ComposerSurface";

const MAX_HEIGHT = 240;
/** The most suggestions the menu lists at once. */
const MAX_HINTS = 12;

interface Hint {
  key: string;
  usage: string;
  description: string;
  insert: string;
}

interface ComposerProps {
  role: Role | undefined;
  people: Mentionable[];
  commands: CommandHint[];
  placeholder: string;
  disabled: string | null;
  running: boolean;
  canStop: boolean;
  /** Shown attached above the box, like T3 Code's approval and status banners. */
  banner?: ReactNode;
  footer?: ReactNode;
  onSubmit: (text: string) => void;
  onStop: () => void;
  onTyping: (text: string) => void;
}

export function Composer({ role, people, commands, placeholder, disabled, running, canStop, banner, footer, onSubmit, onStop, onTyping }: ComposerProps) {
  const [value, setValue] = useState("");
  const [pick, setPick] = useState(0);
  // Escape hides the menu for the text as it stands; typing brings it back.
  const [dismissed, setDismissed] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const menuId = useId();
  const commandHints = suggestions(value, role, commands);
  const mentions = commandHints.length === 0 ? mentionCompletions(value, people) : [];
  const hints: Hint[] = [
    ...commandHints.map((hint) => ({ key: hint.name, usage: hint.usage, description: hint.description, insert: hint.insert ?? `/${hint.name}${hint.usage.includes(" ") ? " " : ""}` })),
    ...mentions.map(({ person, insert }) => ({ key: person.id, usage: `@${person.label}`, description: mentionNote(person), insert })),
  ].slice(0, MAX_HINTS);
  const menuOpen = hints.length > 0 && value !== hints[pick]?.insert && dismissed !== value;
  const optionId = (index: number) => `${menuId}-option-${index}`;

  useEffect(() => {
    const element = area.current;
    if (element === null) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
    // A scrollbar only once the text outgrows the box, not for a line or two.
    element.style.overflowY = element.scrollHeight > MAX_HEIGHT ? "auto" : "hidden";
  }, [value]);

  useEffect(() => setPick(0), [hints.length]);
  // Arrow keys can walk past the menu's visible rows; keep the picked one on screen.
  useEffect(() => {
    if (menuOpen) document.getElementById(optionId(pick))?.scrollIntoView({ block: "nearest" });
  }, [pick, menuOpen]);

  const choose = (hint: Hint) => {
    setValue(hint.insert);
    area.current?.focus();
  };

  const canSend = value.trim() !== "" && disabled === null;
  const submit = () => {
    const text = value.trim();
    if (text === "" || disabled !== null) return;
    onSubmit(text);
    setValue("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (menuOpen) {
      if (event.key === "Escape") {
        event.preventDefault();
        setDismissed(value);
        return;
      }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        setPick((current) => (current + (event.key === "ArrowDown" ? 1 : hints.length - 1)) % hints.length);
        return;
      }
      if (!event.nativeEvent.isComposing && (event.key === "Tab" || (event.key === "Enter" && !event.shiftKey && hints[pick] && !value.includes(" ")))) {
        event.preventDefault();
        choose(hints[pick]!);
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      const withMod = event.metaKey || event.ctrlKey;
      if (preferences().send === "enter" || withMod) {
        event.preventDefault();
        submit();
        return;
      }
    }
    if (event.key === "Escape" && value === "" && running && canStop) {
      event.preventDefault();
      onStop();
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-(--chat-content-max-width) px-(--workspace-gutter) pb-3">
      <ComposerSurface.Shell>
        {banner}
        {menuOpen ? (
          <div id={menuId} role="listbox" aria-label={commandHints.length > 0 ? "Commands" : "People"} className="dropdown-glass absolute inset-x-0 bottom-full z-30 mb-2 max-h-64 overflow-y-auto rounded-xl p-1 shadow-lg">
            {hints.map((hint, index) => (
              <button
                key={hint.key}
                id={optionId(index)}
                type="button"
                tabIndex={-1}
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(hint);
                }}
                role="option"
                aria-selected={index === pick}
                onMouseEnter={() => setPick(index)}
                className={cn("flex w-full items-baseline gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm", index === pick ? "bg-accent text-foreground" : "text-muted-foreground")}
              >
                <span className="min-w-28 shrink-0 font-mono text-xs text-foreground">{hint.usage}</span>
                <span className="min-w-0 truncate text-xs">{hint.description}</span>
              </button>
            ))}
          </div>
        ) : null}
        <ComposerSurface.Host className="after:transition-[border-color] after:duration-200 focus-within:after:border-foreground/16 motion-reduce:after:transition-none dark:focus-within:after:border-foreground/14">
          {/* With a banner attached the outline moves to Main, so the focus cue follows it there. */}
          <ComposerSurface.Main className="after:transition-[border-color] after:duration-200 focus-within:after:border-foreground/16 motion-reduce:after:transition-none dark:focus-within:after:border-foreground/14">
            <div className="relative flex flex-col">
              <textarea
                ref={area}
                rows={1}
                value={value}
                disabled={disabled !== null}
                placeholder={disabled ?? placeholder}
                role="combobox"
                aria-autocomplete="list"
                aria-haspopup="listbox"
                aria-expanded={menuOpen}
                aria-controls={menuOpen ? menuId : undefined}
                aria-activedescendant={menuOpen ? optionId(pick) : undefined}
                onChange={(event) => {
                  setValue(event.target.value);
                  setDismissed(null);
                  onTyping(event.target.value);
                }}
                onKeyDown={onKeyDown}
                className="max-h-60 min-h-12 w-full resize-none overflow-y-hidden bg-transparent px-4 pt-3.5 pb-1.5 text-sm leading-relaxed text-foreground outline-none placeholder:text-placeholder disabled:cursor-not-allowed"
              />
              <div className="flex items-center gap-1 px-2 pb-2">
                <div className="flex min-w-0 flex-1 items-center gap-1 text-xs text-muted-foreground">{footer}</div>
                {running && canStop ? (
                  <Button size="icon-sm" variant="outline" className="rounded-full before:rounded-full" onClick={onStop} aria-label="Stop the run" title="Stop the run (Esc)">
                    <SquareIcon className="size-3 fill-current" />
                  </Button>
                ) : null}
                <Button
                  size="icon-sm"
                  variant={canSend ? "default" : "secondary"}
                  className="rounded-full before:rounded-full disabled:opacity-100 disabled:text-muted-foreground"
                  disabled={!canSend}
                  onClick={submit}
                  aria-label="Send"
                  title={preferences().send === "enter" ? "Send (Enter)" : "Send (⌘Enter)"}
                >
                  <ArrowUpIcon />
                </Button>
              </div>
            </div>
          </ComposerSurface.Main>
        </ComposerSurface.Host>
      </ComposerSurface.Shell>
    </div>
  );
}
