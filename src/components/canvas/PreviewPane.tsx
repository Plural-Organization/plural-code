// The site the host shares, live beside the chat: the host's own server straight from this computer,
// a guest's through the address the host hands out. It reloads when the agent changes files.
import { kindOf, type Command, type FeedItem, type SessionState } from "@plural/client";

type PreviewView = NonNullable<SessionState["preview"]>;
import { ExternalLinkIcon, GlobeIcon, MonitorIcon, RotateCwIcon, SmartphoneIcon, TabletIcon, XIcon } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { t } from "~/i18n";
import { cn } from "~/lib/utils";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";

type Device = "phone" | "tablet" | "desktop";

const DEVICES: { id: Device; label: string; width: number | null; icon: typeof MonitorIcon }[] = [
  { id: "phone", label: "Phone", width: 390, icon: SmartphoneIcon },
  { id: "tablet", label: "Tablet", width: 820, icon: TabletIcon },
  { id: "desktop", label: "Desktop", width: null, icon: MonitorIcon },
];
const DEVICE_KEY = "plural.desktop.preview.device";
// A burst of edits reloads the page once, a moment after the last one lands.
const RELOAD_MS = 450;

interface PreviewPaneProps {
  preview: PreviewView | null;
  isHost: boolean;
  items: FeedItem[];
  send: (command: Command) => void;
  openPreview: (previewId: string) => Promise<string>;
}

export function PreviewPane({ preview, isHost, items, send, openPreview }: PreviewPaneProps) {
  const [editing, setEditing] = useState(false);
  if (preview === null || editing) {
    return isHost ? <PortForm current={preview} send={send} onDone={() => setEditing(false)} onCancel={preview ? () => setEditing(false) : undefined} /> : <NoPreview />;
  }
  return <Live key={preview.id} preview={preview} isHost={isHost} items={items} send={send} openPreview={openPreview} onChange={() => setEditing(true)} />;
}

function Live({ preview, isHost, items, send, openPreview, onChange }: Omit<PreviewPaneProps, "preview"> & { preview: PreviewView; onChange: () => void }) {
  const [address, setAddress] = useState<string | null>(isHost ? `http://localhost:${preview.port}/` : null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  // Nothing answers on the host's port: the frame would show an empty page, so say so instead.
  const [down, setDown] = useState(false);
  const [device, setDevice] = useState<Device>(() => {
    try {
      const saved = localStorage.getItem(DEVICE_KEY);
      return saved === "phone" || saved === "tablet" || saved === "desktop" ? saved : "desktop";
    } catch {
      return "desktop";
    }
  });
  const pick = (next: Device) => {
    setDevice(next);
    try {
      localStorage.setItem(DEVICE_KEY, next);
    } catch {
      // The size still applies until the window closes.
    }
  };

  useEffect(() => {
    if (isHost) return;
    let alive = true;
    setError(null);
    openPreview(preview.id)
      .then((url) => alive && setAddress(url))
      .catch((reason: unknown) => alive && setError(reason instanceof Error ? reason.message : String(reason)));
    return () => {
      alive = false;
    };
  }, [preview.id, isHost, openPreview]);

  // Each load first asks the server again past the cache, so the frame shows the page as it is now;
  // on the host's computer a refused connection shows instead of an empty frame.
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (address === null) return;
    let alive = true;
    setLoading(true);
    fetch(address, { mode: "no-cors", cache: "reload" })
      .then(() => {
        if (!alive) return;
        setDown(false);
        setShown(reload);
      })
      .catch(() => {
        if (!alive) return;
        if (isHost) {
          setDown(true);
          setLoading(false);
        } else setShown(reload);
      });
    return () => {
      alive = false;
    };
  }, [address, reload, isHost]);

  // Every file the agent changes, and every command it runs, may change the page.
  const edits = useMemo(
    () => items.filter((item) => item.kind === "tool" && item.status === "ok" && (item.diff !== null || ["edit", "write", "bash"].includes(kindOf(item.call.name)))).length,
    [items],
  );
  const lastEdits = useRef(edits);
  useEffect(() => {
    if (edits === lastEdits.current) return;
    lastEdits.current = edits;
    const timer = setTimeout(() => setReload((value) => value + 1), RELOAD_MS);
    return () => clearTimeout(timer);
  }, [edits]);

  const stage = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    const fit = () => setBox({ width: element.clientWidth, height: element.clientHeight });
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    fit();
    return () => observer.disconnect();
  }, []);
  const wanted = DEVICES.find((item) => item.id === device)?.width ?? null;
  const inset = wanted === null ? 0 : 24;
  const room = Math.max(0, box.width - inset * 2);
  // A device wider than the pane shrinks to fit, as a browser's device toolbar does.
  const scale = wanted !== null && room > 0 && room < wanted ? room / wanted : 1;
  const frameWidth = wanted ?? box.width;
  const frameHeight = (box.height - inset * 2) / scale;
  const host = `localhost:${preview.port}`;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center gap-1.5 border-b px-2.5 py-1.5">
        <div className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-md bg-muted/60 px-2 text-xs text-muted-foreground" title={address ?? host}>
          <GlobeIcon className="size-3.5 shrink-0" />
          <span className="truncate">
            <span className="text-foreground">{preview.title}</span>
            {preview.title !== host ? <span className="ms-1.5 tabular-nums">{host}</span> : null}
          </span>
        </div>
        <div className="flex items-center rounded-md bg-muted/60 p-0.5" role="radiogroup" aria-label={t("Device width")}>
          {DEVICES.map((item) => (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={device === item.id}
              aria-label={t(item.label)}
              title={item.width ? `${t(item.label)} · ${item.width}px` : t(item.label)}
              onClick={() => pick(item.id)}
              className={cn(
                "flex size-6 items-center justify-center rounded-[5px] text-muted-foreground transition-colors duration-150 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                device === item.id && "bg-background text-foreground shadow-xs",
              )}
            >
              <item.icon className="size-3.5" />
            </button>
          ))}
        </div>
        <Button size="icon-xs" variant="ghost-muted" title={t("Reload")} aria-label={t("Reload")} onClick={() => setReload((value) => value + 1)}>
          <RotateCwIcon />
        </Button>
        <Button size="icon-xs" variant="ghost-muted" title={t("Open in browser")} aria-label={t("Open in browser")} disabled={address === null} onClick={() => address && window.open(address, "_blank")}>
          <ExternalLinkIcon />
        </Button>
      </div>
      <div ref={stage} className={cn("relative min-h-0 flex-1 overflow-hidden", wanted !== null && "bg-muted/30")}>
        {error !== null ? (
          <Notice title={t("The preview did not open")} detail={error} />
        ) : down ? (
          <Notice
            title={t("Nothing answers on {host} yet", { host })}
            detail={t("Start the dev server, or point the preview at another port.")}
            action={
              <div className="flex gap-1.5">
                <Button size="xs" variant="outline" onClick={() => setReload((value) => value + 1)}>
                  <RotateCwIcon /> {t("Try again")}
                </Button>
                <Button size="xs" variant="ghost-muted" onClick={onChange}>
                  {t("Change the port")}
                </Button>
              </div>
            }
          />
        ) : address !== null && shown !== null && box.width > 0 ? (
          <div
            className={cn("absolute overflow-hidden bg-white", wanted !== null && "rounded-lg shadow-[0_8px_30px_-12px_rgb(0_0_0/60%)] ring-1 ring-border")}
            style={{
              width: frameWidth * scale,
              height: frameHeight * scale,
              left: wanted === null ? 0 : Math.max(inset, (box.width - frameWidth * scale) / 2),
              top: inset,
            }}
          >
            <iframe
              key={shown}
              title={t("Preview of {title}", { title: preview.title })}
              src={safeFrame(address)}
              sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
              onLoad={() => setLoading(false)}
              className="origin-top-left border-0 [:root[data-resizing]_&]:pointer-events-none"
              style={{ width: frameWidth, height: frameHeight, transform: scale === 1 ? undefined : `scale(${scale})` }}
            />
          </div>
        ) : null}
        {loading && error === null && !down ? (
          <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center">
            <span className="surface-glass flex items-center gap-1.5 rounded-full border border-border/60 px-2.5 py-1 text-2xs text-muted-foreground shadow-sm">
              <Spinner size="sm" /> {t("Loading the page")}
            </span>
          </div>
        ) : null}
      </div>
      {isHost ? (
        <div className="flex shrink-0 items-center gap-2 border-t px-3 py-1.5 text-2xs text-muted-foreground">
          <span className="truncate">{t("Everyone in the session sees this page")}</span>
          <span className="grow" />
          <Button size="xs" variant="ghost-muted" onClick={onChange}>
            {t("Change the port")}
          </Button>
          <Button size="xs" variant="ghost-destructive" onClick={() => send({ type: "preview.set", port: null })}>
            <XIcon /> {t("Stop sharing")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function PortForm({ current, send, onDone, onCancel }: { current: PreviewView | null; send: (command: Command) => void; onDone: () => void; onCancel?: () => void }) {
  const [value, setValue] = useState(current ? String(current.port) : "5173");
  const port = Number(value);
  const valid = /^\d{1,5}$/.test(value) && port >= 1 && port <= 65535;
  const share = () => {
    if (!valid) return;
    send({ type: "preview.set", port, title: `localhost:${port}` });
    onDone();
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-8 pb-10 text-center">
      <span className="mb-4 flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground ring-1 ring-border">
        <GlobeIcon className="size-5" />
      </span>
      <h3 className="text-base font-semibold text-balance text-foreground">{t("Preview a site running on this computer")}</h3>
      <p className="mt-1.5 max-w-xs text-xs text-pretty text-muted-foreground">{t("Point the preview at your dev server. Everyone in the session sees the page, and it reloads when the agent edits files.")}</p>
      <form
        className="mt-5 flex w-full max-w-xs items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          share();
        }}
      >
        <label className="flex h-8 min-w-0 flex-1 items-center rounded-lg border border-input bg-background ps-2.5 text-sm focus-within:ring-2 focus-within:ring-ring">
          <span className="text-muted-foreground">localhost:</span>
          <input
            autoFocus
            inputMode="numeric"
            aria-label={t("Port")}
            value={value}
            onChange={(event) => setValue(event.target.value.replace(/\D/g, "").slice(0, 5))}
            className="h-full w-full min-w-0 bg-transparent pe-2.5 tabular-nums outline-none"
          />
        </label>
        <Button size="sm" type="submit" disabled={!valid}>
          {t("Show localhost:{port}", { port: valid ? port : "" })}
        </Button>
      </form>
      {onCancel ? (
        <Button size="xs" variant="ghost-muted" className="mt-3" onClick={onCancel}>
          {t("Cancel")}
        </Button>
      ) : null}
    </div>
  );
}

function NoPreview() {
  return <Notice title={t("No preview yet")} detail={t("When the host shares a site from their computer, it shows here.")} />;
}

function Notice({ title, detail, action }: { title: string; detail: string; action?: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-1.5 px-8 pb-10 text-center">
      <p className="text-sm font-medium text-balance text-foreground">{title}</p>
      <p className="max-w-xs text-xs text-pretty text-muted-foreground">{detail}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

/** Only a web page on another origin than the app's may fill the frame: a frame on the app's own
 * origin, or a javascript: address, would reach the app's bridge to this computer. */
function safeFrame(address: string | null): string | undefined {
  if (address === null) return undefined;
  try {
    const url = new URL(address);
    if ((url.protocol === "http:" || url.protocol === "https:") && url.origin !== window.location.origin) return url.toString();
  } catch {
    // Not an address.
  }
  return "about:blank";
}
