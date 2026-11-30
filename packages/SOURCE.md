# Where packages/ comes from

Copied from Plural (`7b7df57`) by `npm run sync`. Do not edit these files here: change them in Plural and sync again.

- `packages/client/src` is Plural's `client/src` (`@plural/client`).
- `packages/engine/src` is part of Plural's `tui/src`: `host-process.ts`, `agent.ts`, `credentials.ts`, `presets.ts`, `sessions.ts`, `settings.ts`, `share.ts`, `control.ts`, `options.ts`, `paths.ts`, `theme.ts`, `extras.ts`, `tools.ts`, `tunnel.ts`, `team-host.ts`.

`tunnel.ts` and `team-host.ts` were added from Plural `cd35bb0` (same as the 0.3.0 release branch), without a full sync.
