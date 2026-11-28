// A file edit the way people read one in a code review: the file, how much changed, old and new
// line numbers, added and removed lines tinted, and the gaps between hunks marked. It opens with
// a short reveal so the change lands where the eye already is.
import { FileCodeIcon } from "lucide-react";
import { useMemo } from "react";
import { cn } from "~/lib/utils";

type Line = { kind: "add" | "del" | "ctx"; text: string; old: number | null; new: number | null } | { kind: "hunk"; text: string };

interface Parsed {
  path: string | null;
  lines: Line[];
  added: number;
  removed: number;
}

/** Whether text is a unified diff (an edit tool's output often is). */
export function looksLikeDiff(text: string): boolean {
  return /^(---|\+\+\+) /m.test(text) && /^@@ -\d+/m.test(text);
}

export function parseDiff(text: string): Parsed {
  const lines: Line[] = [];
  let path: string | null = null;
  let oldAt = 0;
  let newAt = 0;
  let added = 0;
  let removed = 0;
  for (const raw of text.split("\n")) {
    if (raw.startsWith("+++ ")) {
      path = raw.slice(4).replace(/^b\//, "").trim() || path;
      continue;
    }
    if (raw.startsWith("--- ")) {
      path = path ?? (raw.slice(4).replace(/^a\//, "").trim() || null);
      continue;
    }
    const hunk = raw.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/);
    if (hunk) {
      oldAt = Number(hunk[1]);
      newAt = Number(hunk[2]);
      lines.push({ kind: "hunk", text: hunk[3]?.trim() ?? "" });
      continue;
    }
    if (raw.startsWith("+")) {
      lines.push({ kind: "add", text: raw.slice(1), old: null, new: newAt++ });
      added++;
    } else if (raw.startsWith("-")) {
      lines.push({ kind: "del", text: raw.slice(1), old: oldAt++, new: null });
      removed++;
    } else if (raw.startsWith("\\")) {
      continue;
    } else if (lines.length > 0) {
      lines.push({ kind: "ctx", text: raw.startsWith(" ") ? raw.slice(1) : raw, old: oldAt++, new: newAt++ });
    }
  }
  while (lines.length > 0 && lines.at(-1)!.kind === "ctx" && (lines.at(-1) as { text: string }).text === "") lines.pop();
  return { path, lines, added, removed };
}

/** "+3 −1" with a five-block bar, like a code host's change summary. */
export function DiffStats({ added, removed, className }: { added: number; removed: number; className?: string }) {
  const total = added + removed || 1;
  const greens = Math.round((added / total) * 5);
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 font-mono text-2xs tabular-nums", className)}>
      {added > 0 ? <span className="text-diff-addition-foreground">+{added}</span> : null}
      {removed > 0 ? <span className="text-diff-deletion-foreground">−{removed}</span> : null}
      <span className="flex gap-px" aria-hidden>
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={cn("size-1.5 rounded-[1px]", index < greens ? "bg-diff-addition" : index < (removed > 0 ? 5 : greens) ? "bg-diff-deletion" : "bg-foreground/15")} />
        ))}
      </span>
    </span>
  );
}

export function DiffView({ text, fallbackPath }: { text: string; fallbackPath?: string }) {
  const diff = useMemo(() => parseDiff(text), [text]);
  const path = diff.path ?? fallbackPath ?? "file";
  const slash = path.lastIndexOf("/");
  return (
    <div className="diff-reveal ms-7 mt-1 mb-2 overflow-hidden rounded-xl bg-code ring-1 ring-foreground/8 ring-inset">
      <div className="flex min-w-0 items-center gap-2 border-b border-foreground/8 px-3 py-1.5">
        <FileCodeIcon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 truncate font-mono text-xs">
          {slash > 0 ? <span className="text-muted-foreground">{path.slice(0, slash + 1)}</span> : null}
          <span className="text-foreground">{path.slice(slash + 1)}</span>
        </span>
        <DiffStats added={diff.added} removed={diff.removed} className="ms-auto" />
      </div>
      <div className="max-h-96 overflow-auto">
        <table className="w-full border-collapse font-mono text-xs leading-[1.6]">
          <tbody>
            {diff.lines.map((line, index) =>
              line.kind === "hunk" ? (
                <tr key={index} className="diff-line bg-foreground/[0.03] text-muted-foreground" style={{ animationDelay: `${Math.min(index, 40) * 10}ms` }}>
                  <td colSpan={4} className="px-3 py-0.5 text-2xs">
                    ⋯ {line.text}
                  </td>
                </tr>
              ) : (
                <tr
                  key={index}
                  className={cn("diff-line", line.kind === "add" && "bg-diff-addition/10", line.kind === "del" && "bg-diff-deletion/10")}
                  style={{ animationDelay: `${Math.min(index, 40) * 10}ms` }}
                >
                  <td className={cn("w-1 p-0", line.kind === "add" && "bg-diff-addition", line.kind === "del" && "bg-diff-deletion")} />
                  <td className="w-10 px-2 text-end text-muted-foreground/60 select-none">{line.old ?? ""}</td>
                  <td className="w-10 px-2 text-end text-muted-foreground/60 select-none">{line.new ?? ""}</td>
                  <td className="pe-3 whitespace-pre">
                    <span className={cn("me-2 inline-block w-2 select-none", line.kind === "add" ? "text-diff-addition-foreground" : line.kind === "del" ? "text-diff-deletion-foreground" : "text-transparent")}>
                      {line.kind === "add" ? "+" : line.kind === "del" ? "−" : " "}
                    </span>
                    <span className={cn(line.kind === "add" ? "text-diff-addition-foreground" : line.kind === "del" ? "text-diff-deletion-foreground" : "text-foreground/80")}>{line.text || " "}</span>
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
