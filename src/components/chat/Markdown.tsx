import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

// The same small Markdown reader as Plural's web client, drawn with T3 Code's chat typography.
type Block =
  | { kind: "code"; lang: string; text: string }
  | { kind: "heading"; level: number; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "quote"; text: string }
  | { kind: "paragraph"; text: string };

const FENCE = /^```\s*([\w+-]*)\s*$/;
const HEADING = /^(#{1,4})\s+(.*)$/;
const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBERED = /^\s*\d+[.)]\s+(.*)$/;

function blocks(source: string): Block[] {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const out: Block[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index]!;
    const fence = FENCE.exec(line);
    if (fence) {
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !/^```\s*$/.test(lines[index]!)) {
        body.push(lines[index]!);
        index += 1;
      }
      index += 1;
      out.push({ kind: "code", lang: fence[1] ?? "", text: body.join("\n") });
      continue;
    }
    if (line.trim() === "") {
      index += 1;
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading) {
      out.push({ kind: "heading", level: heading[1]!.length, text: heading[2]! });
      index += 1;
      continue;
    }
    if (BULLET.test(line) || NUMBERED.test(line)) {
      const ordered = NUMBERED.test(line);
      const items: string[] = [];
      while (index < lines.length) {
        const match = (ordered ? NUMBERED : BULLET).exec(lines[index]!);
        if (match) items.push(match[1]!);
        else if (/^\s{2,}\S/.test(lines[index]!) && items.length > 0) items[items.length - 1] += ` ${lines[index]!.trim()}`;
        else break;
        index += 1;
      }
      out.push({ kind: "list", ordered, items });
      continue;
    }
    if (line.startsWith(">")) {
      const body: string[] = [];
      while (index < lines.length && lines[index]!.startsWith(">")) {
        body.push(lines[index]!.replace(/^>\s?/, ""));
        index += 1;
      }
      out.push({ kind: "quote", text: body.join(" ") });
      continue;
    }
    const body: string[] = [];
    while (
      index < lines.length &&
      lines[index]!.trim() !== "" &&
      !FENCE.test(lines[index]!) &&
      !HEADING.test(lines[index]!) &&
      !BULLET.test(lines[index]!) &&
      !NUMBERED.test(lines[index]!)
    ) {
      body.push(lines[index]!);
      index += 1;
    }
    out.push({ kind: "paragraph", text: body.join("\n") });
  }
  return out;
}

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\s][^*\n]*\*|(?<![\w])_[^_\s][^_\n]*_(?![\w]))|(\[[^\]\n]+\]\(https?:\/\/[^)\s]+\))|(@[\w.-]+)/g;

function inline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(INLINE)) {
    const at = match.index ?? 0;
    if (at > last) nodes.push(text.slice(last, at));
    const token = match[0];
    if (match[1]) {
      nodes.push(
        <code key={key++} className="rounded-md bg-code px-1 py-0.5 font-mono text-[0.9em]">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (match[2]) {
      nodes.push(<strong key={key++} className="font-semibold">{token.slice(2, -2)}</strong>);
    } else if (match[3]) {
      nodes.push(<em key={key++}>{token.slice(1, -1)}</em>);
    } else if (match[4]) {
      const split = token.indexOf("](");
      nodes.push(
        <a key={key++} href={token.slice(split + 2, -1)} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-2 hover:underline">
          {token.slice(1, split)}
        </a>,
      );
    } else {
      nodes.push(<span key={key++} className="font-medium text-primary">{token}</span>);
    }
    last = at + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function Markdown({ text, streaming = false, className }: { text: string; streaming?: boolean; className?: string }) {
  return (
    <div className={cn("chat-markdown min-w-0 space-y-3 text-sm leading-relaxed wrap-break-word", className)}>
      {blocks(text).map((block, index) => {
        switch (block.kind) {
          case "code":
            return (
              <pre key={index} className="overflow-x-auto rounded-xl border bg-code px-3 py-2.5 font-mono text-xs leading-relaxed" data-lang={block.lang || undefined}>
                <code>{block.text}</code>
              </pre>
            );
          case "heading": {
            const size = ["text-lg", "text-base", "text-sm", "text-sm"][block.level - 1] ?? "text-sm";
            return (
              <p key={index} className={cn("font-semibold text-foreground", size)}>
                {inline(block.text)}
              </p>
            );
          }
          case "list": {
            const Tag = block.ordered ? "ol" : "ul";
            return (
              <Tag key={index} className={cn("space-y-1 ps-5", block.ordered ? "list-decimal" : "list-disc")}>
                {block.items.map((item, position) => (
                  <li key={position}>{inline(item)}</li>
                ))}
              </Tag>
            );
          }
          case "quote":
            return (
              <blockquote key={index} className="border-s-2 ps-3 text-muted-foreground">
                {inline(block.text)}
              </blockquote>
            );
          case "paragraph":
            return (
              <p key={index} className="whitespace-pre-wrap">
                {inline(block.text)}
              </p>
            );
        }
      })}
      {streaming ? <span className="inline-block h-4 w-1.5 translate-y-0.5 animate-pulse rounded-sm bg-foreground/60" /> : null}
    </div>
  );
}
