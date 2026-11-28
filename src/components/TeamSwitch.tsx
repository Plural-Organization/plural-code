// Which team this computer works in, kept quiet at the foot of the sidebar: a small mark and the
// name, and a menu to switch. Only sessions started after a switch show to the new team. Creating,
// joining, inviting and leaving happen in the team window (TeamDialog).
import { CheckIcon, ChevronsUpDownIcon, Settings2Icon, UsersRoundIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { t } from "~/i18n";
import { desktop, type TeamInfo } from "~/platform";
import { TeamDialog, TeamMark } from "./TeamDialog";
import { Menu, MenuGroup, MenuGroupLabel, MenuItem, MenuPopup, MenuSeparator, MenuTrigger } from "./ui/menu";

// `onSetUp` (the Sharing settings) is kept for callers; the team window covers the setup now.
export function TeamSwitch(_props: { onSetUp?: () => void }) {
  const [list, setList] = useState<TeamInfo[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const load = useCallback(
    () =>
      desktop()
        .teams()
        .catch(() => [] as TeamInfo[])
        .then((teams) => {
          setList(teams);
          return teams;
        }),
    [],
  );
  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 60_000);
    return () => clearInterval(timer);
  }, [load]);
  if (list === null) return null;
  const current = list.find((team) => team.current) ?? null;
  const dialog = <TeamDialog open={open} onOpenChange={setOpen} teams={list} onChanged={load} />;
  if (current === null) {
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} className="mx-2 mb-1 flex h-7 items-center gap-2 rounded-[var(--control-radius)] px-2 text-2xs text-sidebar-muted-foreground transition hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <UsersRoundIcon className="size-3.5" /> {t("Work with a team")}
        </button>
        {dialog}
      </>
    );
  }
  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <button
              type="button"
              title={t("Team: {name}", { name: current.name })}
              className="group mx-2 mb-1 flex h-7 min-w-0 items-center gap-2 rounded-[var(--control-radius)] px-2 text-left text-xs text-sidebar-muted-foreground transition hover:bg-sidebar-row-hover hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none data-popup-open:bg-sidebar-row-hover"
            />
          }
        >
          <TeamMark name={current.name} />
          <span className="min-w-0 flex-1 truncate">
            <span className="text-sidebar-foreground/90">{current.name}</span>
            <span className="ms-1.5 text-2xs">{t("as {name}", { name: current.as })}</span>
          </span>
          <ChevronsUpDownIcon className="size-3.5 shrink-0 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100" />
        </MenuTrigger>
        <MenuPopup align="start" side="top" className="min-w-60">
          <MenuGroup>
            <MenuGroupLabel>{t("Your teams")}</MenuGroupLabel>
            {list.map((team) => (
              <MenuItem
                key={team.id}
                onClick={async () => {
                  if (team.current) return;
                  const result = await desktop().useTeam(team.id);
                  setNote(result.ok ? t("New sessions show to {name}", { name: team.name }) : result.message);
                  void load();
                }}
              >
                <TeamMark name={team.name} className="size-4 text-[9px]" />
                <span className="min-w-0 flex-1 truncate">{team.name}</span>
                <span className="text-2xs text-muted-foreground">{team.role === "owner" ? t("Owner") : t("Member")}</span>
                {team.current ? <CheckIcon className="size-3.5" /> : null}
              </MenuItem>
            ))}
          </MenuGroup>
          <MenuSeparator />
          <div className="max-w-64 px-2 py-1.5 text-2xs leading-relaxed text-muted-foreground">{note ?? t("Sessions you start show to this team; running ones stay where they are.")}</div>
          <MenuItem onClick={() => setOpen(true)}>
            <Settings2Icon /> {t("Team settings")}
          </MenuItem>
        </MenuPopup>
      </Menu>
      {dialog}
    </>
  );
}
