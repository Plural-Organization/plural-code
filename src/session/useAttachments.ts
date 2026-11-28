// Files and screenshots on their way into a prompt. Each is read, checked against the host's
// limits, sent with file.attach, and ready once the room's attachment.added names its id.
import type { Command, Projection } from "@plural/client";
import { useEffect, useRef, useState } from "react";
import { t } from "~/i18n";

// The host's defaults (src/plural/host/config.py): images reach the model as pictures, other files as text.
export const IMAGE_LIMIT = 2_500_000;
export const FILE_LIMIT = 1_048_576;
const WAIT_MS = 15_000;

export type AttachmentStatus = "reading" | "uploading" | "ready" | "error";

export interface Attachment {
  key: string;
  name: string;
  size: number;
  image: boolean;
  /** An object URL of the picture, for an image. */
  preview: string | null;
  status: AttachmentStatus;
  sha256: string;
  id: string | null;
  error: string | null;
}

// Pictures this person sent, by file name, so their own messages can show them. The host hands out
// only board pictures, so someone else's attachment shows as its name.
const sentPictures = new Map<string, string>();
export function sentPicture(name: string): string | null {
  return sentPictures.get(name) ?? null;
}

/** The media type the host would see, judged by the bytes as the host does. */
function imageType(data: Uint8Array): string | null {
  const starts = (bytes: number[], at = 0) => bytes.every((byte, index) => data[at + index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

// A file goes as text only if it reads as text: no known binary header and almost no control bytes.
function looksLikeText(data: Uint8Array): boolean {
  const head = data.subarray(0, 8192);
  if (head.includes(0) || (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) || (head[0] === 0x50 && head[1] === 0x4b)) return false;
  const control = head.filter((byte) => byte < 9 || (byte > 13 && byte < 32)).length;
  return control <= head.length / 100;
}

function base64(data: Uint8Array): string {
  let text = "";
  for (let index = 0; index < data.length; index += 0x8000) text += String.fromCharCode(...data.subarray(index, index + 0x8000));
  return btoa(text);
}

async function sha256(data: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", data as BufferSource);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function megabytes(bytes: number): string {
  return bytes >= 1_000_000 ? `${(bytes / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/** A pasted screenshot arrives as image.png; give it a name that says when it was taken. */
function nameOf(file: File): string {
  if (file.name && file.name !== "image.png" && file.name !== "blob") return file.name;
  const now = new Date();
  const two = (value: number) => String(value).padStart(2, "0");
  const ext = file.type === "image/jpeg" ? "jpg" : file.type.startsWith("image/") ? file.type.slice(6) : "png";
  return `screenshot-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}.${ext}`;
}

export function useAttachments(projection: Projection, request: (command: Command) => Promise<void>) {
  const [items, setItems] = useState<Attachment[]>([]);
  const counter = useRef(0);
  const retries = useRef(new Map<string, () => Promise<void>>());
  const latest = useRef(items);
  latest.current = items;

  // Previews not sent are freed when the session closes.
  useEffect(() => () => latest.current.forEach((item) => item.preview && ![...sentPictures.values()].includes(item.preview) && URL.revokeObjectURL(item.preview)), []);

  const patch = (key: string, changes: Partial<Attachment>) => setItems((current) => current.map((item) => (item.key === key ? { ...item, ...changes } : item)));

  const findId = (hash: string): string | null =>
    Object.values(projection.state.attachments).find((meta) => meta.sha256 === hash && meta.owner_id === projection.meId)?.id ?? null;

  const upload = async (key: string, name: string, data: Uint8Array, hash: string) => {
    patch(key, { status: "uploading", error: null });
    try {
      await request({ type: "file.attach", name, content_b64: base64(data), sha256: hash });
    } catch (error) {
      patch(key, { status: "error", error: error instanceof Error ? error.message : String(error) });
      return;
    }
    const deadline = Date.now() + WAIT_MS;
    while (Date.now() < deadline) {
      const id = findId(hash);
      if (id !== null) {
        patch(key, { status: "ready", id });
        return;
      }
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    patch(key, { status: "error", error: t("The host did not confirm the upload.") });
  };

  const add = async (file: File) => {
    counter.current += 1;
    const key = `a${counter.current}`;
    const name = nameOf(file);
    const guessImage = file.type.startsWith("image/");
    const preview = guessImage ? URL.createObjectURL(file) : null;
    const base: Attachment = { key, name, size: file.size, image: guessImage, preview, status: "reading", sha256: "", id: null, error: null };
    setItems((current) => [...current, base]);
    const fail = (error: string) => patch(key, { status: "error", error });
    let data: Uint8Array;
    try {
      data = new Uint8Array(await file.arrayBuffer());
    } catch {
      fail(t("Could not read this file."));
      return;
    }
    const image = imageType(data) !== null;
    const limit = image ? IMAGE_LIMIT : FILE_LIMIT;
    if (data.byteLength > limit) {
      fail(t("Too big: the limit is {limit}", { limit: megabytes(limit) }));
      return;
    }
    if (!image && !looksLikeText(data)) {
      fail(t("Only images and text files reach the agent"));
      return;
    }
    if (!image && preview) {
      URL.revokeObjectURL(preview);
      patch(key, { image: false, preview: null });
    }
    const hash = await sha256(data);
    patch(key, { sha256: hash, image });
    const known = findId(hash);
    if (known !== null) {
      patch(key, { status: "ready", id: known });
      return;
    }
    await upload(key, name, data, hash);
    // Kept for a retry.
    retries.current.set(key, () => upload(key, name, data, hash));
  };

  const retry = (key: string) => void retries.current.get(key)?.();

  const remove = (key: string) =>
    setItems((current) => {
      current.filter((item) => item.key === key).forEach((item) => item.preview && URL.revokeObjectURL(item.preview));
      retries.current.delete(key);
      return current.filter((item) => item.key !== key);
    });

  /** Hands over the ready ids and clears the tray; the pictures stay for the sent message. */
  const take = (): string[] => {
    const ready = items.filter((item) => item.status === "ready" && item.id !== null);
    ready.forEach((item) => item.preview && sentPictures.set(item.name, item.preview));
    items.filter((item) => item.status === "error").forEach((item) => item.preview && URL.revokeObjectURL(item.preview));
    retries.current.clear();
    setItems([]);
    return ready.map((item) => item.id!);
  };

  const busy = items.some((item) => item.status === "reading" || item.status === "uploading");
  const ready = items.filter((item) => item.status === "ready").length;
  const ids = items.filter((item) => item.status === "ready" && item.id !== null).map((item) => item.id!);
  return { items, ids, add: (files: File[]) => files.forEach((file) => void add(file)), remove, retry, take, busy, ready };
}

export type Attachments = ReturnType<typeof useAttachments>;
