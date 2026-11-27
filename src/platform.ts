// What the desktop app's main process offers the page (see electron/preload.ts).

export interface SavedSession {
  room: string;
  title: string;
  workspace: string | null;
  host_name: string | null;
  created_at: string;
  updated_at: string;
  prompts: number;
  people: number;
}

export interface Hosted {
  room: string;
  folder: string;
  hostLink: string;
  guestLink: string;
  note: string | null;
  shared: boolean;
}

export interface TelegramStatus {
  state: "off" | "starting" | "on" | "error";
  hasToken: boolean;
  bot: string | null;
  pairing: string | null;
  owners: string[];
  chats: number;
  error: string | null;
}

export interface PluralDesktop {
  whoami(): Promise<{ name: string; platform: string }>;
  pickFolder(): Promise<{ folder: string; name: string } | null>;
  sessions(): Promise<SavedSession[]>;
  hosted(): Promise<Hosted[]>;
  start(folder: string, resume: string | null, share?: "relay" | "local" | null): Promise<Hosted>;
  stop(room: string): Promise<void>;
  copy(text: string): Promise<void>;
  reveal(folder: string): Promise<string>;
  onMenu(listener: (action: string) => void): () => void;
  openUrl(url: string): Promise<void>;
  telegram(): Promise<TelegramStatus>;
  telegramConnect(token: string | null): Promise<TelegramStatus>;
  telegramDisconnect(): Promise<TelegramStatus>;
  telegramForget(): Promise<TelegramStatus>;
  onTelegram(listener: (status: TelegramStatus) => void): () => void;
}

declare global {
  interface Window {
    plural?: PluralDesktop;
  }
}

export function desktop(): PluralDesktop {
  if (window.plural === undefined) {
    throw new Error("Plural's desktop bridge is missing: open this page from the Plural app.");
  }
  return window.plural;
}

/** Electron rejects with "Error invoking remote method 'x': Error: message"; keep the message. */
export function reason(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error);
  return text.replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
}

export function folderName(path: string): string {
  return path.replace(/\/+$/, "").split("/").pop() || path;
}

export function ago(iso: string, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 7 * 86_400) return `${Math.floor(seconds / 86_400)}d`;
  return `${Math.floor(seconds / (7 * 86_400))}w`;
}
