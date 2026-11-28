// Which team this computer works in, kept quiet at the foot of the sidebar: a small mark and the
// name, and a menu to switch. Only sessions started after a switch show to the new team.
import { CheckIcon, ChevronsUpDownIcon, UsersRoundIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "~/lib/utils";
import { desktop, type TeamInfo } from "~/platform";
import { orbFor } from "./chat/Timeline";
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "./ui/menu";

function TeamMark({ name, className }: { name: string; className?: string }) {
  return (
    <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-md text-[10px] font-bold text-black/80 shadow-[inset_0_1px_1px_rgb(255_255_255/45%)]", className)} style={orbFor(`team:${name}`)} aria-hidden>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function TeamSwitch({ onSetUp }: { onSetUp: () => void }) {
  const [list, setList] = useState<TeamInfo[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(() => void desktop().teams().then(setList).catch(() => setList([])), []);
  useEffect(() => {
    load();
    const timer = setInterval(load, 60_000);
    return () => clearInterval(timer);
  }, [load]);
  if (list === null) return null;
  const current = list.find((team) => team.current) ?? null;
  if (current === null) {
    return (
      <button type="button" onClick={onSetUp} className="mx-2 mb-1 flex h-7 items-center gap-2 rounded-[var(--control-radius)] px-2 text-2xs text-sidebar-muted-foreground transition hover:bg-sidebar-row-hover hover:text-sidebar-foreground">
        <UsersRoundIcon className="size-3.5" /> Work with a team
      </button>
    );
  }
  return (
    <Menu>
      <MenuTrigger
        render={
          <button
            type="button"
            title={`Team: ${current.name}`}
            className="group mx-2 mb-1 flex h-7 min-w-0 items-center gap-2 rounded-[var(--control-radius)] px-2 text-left text-xs text-sidebar-muted-foreground transition hover:bg-sidebar-row-hover hover:text-sidebar-foreground data-popup-open:bg-sidebar-row-hover"
          />
        }
      >
        <TeamMark name={current.name} />
        <span className="min-w-0 flex-1 truncate">
          <span className="text-sidebar-foreground/90">{current.name}</span>
          <span className="ms-1.5 text-2xs">as {current.as}</span>
        </span>
        <ChevronsUpDownIcon className="size-3.5 shrink-0 opacity-0 transition group-hover:opacity-100" />
      </MenuTrigger>
      <MenuPopup align="start" side="top" className="min-w-60">
        <MenuGroup>
          <MenuGroupLabel>Your teams</MenuGroupLabel>
          {list.map((team) => (
            <MenuItem
              key={team.id}
              onClick={async () => {
                if (team.current) return;
                const result = await desktop().useTeam(team.id);
                setNote(result.ok ? `New sessions show to ${team.name}` : result.message);
                load();
              }}
            >
              <TeamMark name={team.name} className="size-4 text-[9px]" />
              <span className="min-w-0 flex-1 truncate">{team.name}</span>
              <span className="text-2xs text-muted-foreground">{team.role}</span>
              {team.current ? <CheckIcon className="size-3.5" /> : null}
            </MenuItem>
          ))}
        </MenuGroup>
        <MenuSeparator />
        <div className="max-w-64 px-2 py-1.5 text-2xs leading-relaxed text-muted-foreground">{note ?? "Sessions you start show to this team; running ones stay where they are."}</div>
        <MenuItem onClick={onSetUp}>
          <UsersRoundIcon /> Team settings
        </MenuItem>
      </MenuPopup>
    </Menu>
  );
}
