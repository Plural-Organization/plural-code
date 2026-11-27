// Pick how you look: one of Plural's orbs, or a photo of your own, cropped square and kept here.
import { CameraIcon, CheckIcon } from "lucide-react";
import { useRef } from "react";
import { cn } from "~/lib/utils";
import { setLook, useLook } from "~/state/profile";
import { ORBS, orbStyle } from "../chat/Timeline";
import { MyAvatar } from "../MyAvatar";

function squarePhoto(file: File, size = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      canvas.getContext("2d")?.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.9));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file is not a picture."));
    };
    image.src = url;
  });
}

export function AvatarPicker({ seed }: { seed: string }) {
  const look = useLook();
  const file = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-foreground/[0.03] p-4 ring-1 ring-foreground/8">
      <div className="flex items-center gap-3">
        <MyAvatar seed={seed} className="size-14" />
        <div className="min-w-0">
          <p className="text-sm font-medium">Your avatar</p>
          <p className="text-xs text-muted-foreground">An orb, or a photo of your own.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => file.current?.click()}
          className={cn("flex size-10 items-center justify-center rounded-full bg-foreground/[0.06] text-muted-foreground ring-1 ring-foreground/10 transition hover:scale-105 hover:text-foreground", look.kind === "photo" && "ring-2 ring-primary")}
          title="Use a photo"
        >
          <CameraIcon className="size-4" />
        </button>
        {ORBS.map((_, index) => {
          const selected = look.kind === "orb" && look.index === index;
          return (
            <button
              key={index}
              type="button"
              title={`Orb ${index + 1}`}
              onClick={() => setLook({ kind: "orb", index })}
              className={cn("flex size-10 items-center justify-center rounded-full shadow-[inset_0_1px_1px_rgb(255_255_255/45%),0_2px_6px_-2px_rgb(0_0_0/50%)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:scale-110", selected && "ring-2 ring-foreground/80 ring-offset-2 ring-offset-background")}
              style={orbStyle(index)}
            >
              {selected ? <CheckIcon className="size-4 text-white drop-shadow" /> : null}
            </button>
          );
        })}
      </div>
      {look.kind !== "auto" ? (
        <button type="button" className="self-start text-xs text-muted-foreground hover:text-foreground" onClick={() => setLook({ kind: "auto" })}>
          Use the orb my name gives
        </button>
      ) : null}
      <input
        ref={file}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (event) => {
          const picked = event.target.files?.[0];
          if (picked) setLook({ kind: "photo", data: await squarePhoto(picked) });
        }}
      />
    </div>
  );
}
