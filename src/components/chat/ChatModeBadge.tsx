// The composer's note on who the agent answers. The host can switch it for this session here;
// everyone else just sees "@plrl" when plain messages are team chat.
import { AGENT_MENTION, inMentionMode, type Command, type SessionState } from "@plural/client";
import { AtSignIcon, MessagesSquareIcon } from "lucide-react";
import { Button } from "../ui/button";
import { Menu, MenuGroup, MenuGroupLabel, MenuPopup, MenuRadioGroup, MenuRadioItem, MenuTrigger } from "../ui/menu";

export function ChatModeBadge({ state, isHost, send }: { state: SessionState; isHost: boolean; send: (command: Command) => void }) {
  const mention = inMentionMode(state);
  const tag = `@${AGENT_MENTION.label}`;
  const title = mention ? `Only messages with ${tag} go to the agent; the rest is team chat` : "Every message goes to the agent";
  const face = mention ? (
    <>
      <AtSignIcon className="size-3 -me-0.5" />
      {AGENT_MENTION.label}
    </>
  ) : (
    <>
      <MessagesSquareIcon className="size-3" />
      every message
    </>
  );
  if (!isHost) return mention ? <span className="inline-flex items-center gap-0.5" title={title}>{face}</span> : null;
  return (
    <Menu>
      <MenuTrigger render={<Button size="xs" variant="ghost-muted" className="gap-1" title={`${title}. Click to change.`} />}>{face}</MenuTrigger>
      <MenuPopup align="start">
        <MenuGroup>
          <MenuGroupLabel>Who the agent answers here</MenuGroupLabel>
          <MenuRadioGroup value={state.chat_mode} onValueChange={(value) => send({ type: "session.set_chat_mode", mode: value as "mention" | "all" })}>
            <MenuRadioItem value="all">Every message</MenuRadioItem>
            <MenuRadioItem value="mention">Only messages with {tag}</MenuRadioItem>
          </MenuRadioGroup>
        </MenuGroup>
      </MenuPopup>
    </Menu>
  );
}
