# Architecture

How DraftPuck fits together, and where to put new code. For setup see [environment.md](./environment.md); for the
contribution workflow see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Projects

| Project | What it holds | Depends on |
|---|---|---|
| `DraftPuck.Domain` | The database entities and the enums they use. Nothing else, and no dependencies | — |
| `DraftPuck.Application` | Features as MediatR commands, queries and notification handlers, one folder per area under `Features/`, with their DTOs (including the NHL game model in `Features/Games`), notifications and queue messages. Service interfaces in `Common/Interfaces`, options in `Common/Options` | Domain |
| `DraftPuck.Infrastructure` | EF Core (`DraftPuckContext`, migrations), Redis, SignalR, the NHL API client, Azure Storage, Firebase | Application, Domain |
| `DraftPuck.Web` | ASP.NET Core API (`Features/*Controller.cs`), the SignalR hub endpoint, and the Vue app in `ClientApp/` | all |
| `DraftPuck.Worker` | Azure Functions: the daily schedule load, game polling, achievement checks | Application, Infrastructure |
| `DraftPuck.DiscordBot` | The Discord bot; tells Web about Discord events through the internal API (`api/internal`, API-key protected). A client of that API only, with its own options and request type: it needs no database, cache or other app services | — |
| `DraftPuck.Tests` | xUnit tests against real SQL Server and Redis (Testcontainers) | all |

Controllers stay thin: they turn a request into a command or query and `mediator.Send` it. Business rules live in
handlers, and handlers talk to the database through `IDbContext`.

## Side effects are notifications

When something happens, the handler that did it publishes a notification instead of doing every follow-up itself.
For example, `MakePickCommandHandler` publishes `PickMadeNotification`; `LobbyEventHandler` turns it into a lobby
event (the feed), and `LobbyEventCreatedHandler` pushes that to clients. To react to something new, add an
`INotificationHandler<...>` rather than editing the handler that raised it.

Notifications are published in-process, in order, and run synchronously. A handler that must not fail its publisher
(pushes, bot picks) catches and logs its own errors.

## A game's day

1. **10:01 UTC**, `ApplyCutoffFunction` (Worker): deactivates yesterday's lobbies and loads today's schedule
   (`RefreshScheduleCommand`), queuing one `ProcessGameMessage` per game. The "NHL day" switches at 10:00 UTC
   (`GameProcessingHelpers.CutoffHours`). The achievements a lobby's end awards are given without a push (it's the
   early hours in North America); the recap push names them.
2. **Each poll**, `ProcessGameFunction` → `ProcessGameCommandHandler`:
   - fetches the game from the NHL API and the previous poll's copy from Redis (`IGameCache`);
   - syncs rosters (`GameRosterSync`): refetches changed lineups, and removes picks of players who left the lineup
     ("scratched", with a push to the pick's owner);
   - works out what happened to each goal (`GoalMatcher`): matched by content first (scorer, period, clock within 3s)
     because the NHL renumbers plays, then by play ID;
   - saves the game and pushes what changed since the last poll to every client (`GameChanged`, `GameChangesDto`);
   - publishes goal notifications, which award, revoke or re-key drinks (see *Goal corrections* below);
   - sends pregame alerts and bot picks, and queues the next poll (`GameProcessingHelpers.GetPollDelay`: 10s while
     live, 1 min near puck drop, 10 min before that).
3. Polling stops once the game is final.
4. **Noon Eastern**, `SendRecapNotificationsFunction` (Worker, fires at 16:00 and 17:00 UTC for daylight saving):
   one push per player from last night's lobbies that saw drinks, naming their awards and lobby-end achievements and
   opening the post-game page (`SendRecapNotificationsCommandHandler`). Players can turn it off (Recap setting).

Failures schedule a 2-minute retry. NHL API outages log a warning; anything else logs an error. If a game's chain of
poll messages stops anyway (a message moved to the poison queue), `RestartStalledPollingFunction` notices within a
minute or so of the next poll being 5 minutes overdue and queues a poll to restart it.

## Real time

Clients connect to the SignalR hub at `/hub` (`LobbyHub`) and join their lobby's group. The Worker sends through the
same hub via the Redis backplane, so either process can push. Messages:

| Message | Sent to | Client reaction |
|---|---|---|
| `LobbyEvent` | the lobby | refetch the lobby, add to the feed, maybe toast (`useLobbyEvents`) |
| `Message` | the lobby | add to chat, count unread (`useLobbyChat`) |
| `LobbyStateChanged` | the lobby | refetch the lobby |
| `GameChanged` | everyone | apply the changes to that game in place (`stores/games.ts`) |

Every lobby page shows every game of the day, so every client gets every game's changes. A live game is ~50 KB, mostly
plays, and is polled every 10 seconds, so a push carries only what changed: the clock, score and other small fields,
the plays that are new or changed (with every play's ID, in order), and rosters or lineups only when they changed.
Changes apply only to the copy they were made from (`BaseUpdatedUtc`); a page holding any other copy (it missed a push)
fetches that game (`GET api/games/{id}`) instead.

On the client, `useLobbyConnection` owns the connection: retries, auto-reconnect, rejoining the group, and pausing
while the tab is hidden. After every (re)connect, and every 5 minutes as a safety net for lost pushes, the page
refetches everything (`resync`). Games carry an `UpdatedUtc` stamp so an older copy never overwrites a newer one.

**The TV page** (`/lobby/<code>/tv`, or `/tv` to type a code) puts a lobby up for the room. It *watches* rather than
joins: anyone with the join code can watch a live lobby (`WatchLobby` on the hub, `GET api/lobbies/{code}/watch` for
the lobby with its chat and feed), the same way anyone with the code can join it. It's built to run unattended all
night (`useLobbyWatch`): on top of the connection's own retries, overlapping lobby refetches merge into one
(`coalesced`), the screen is kept awake (`useWakeLock`), and a page that hasn't synced for 16 minutes reloads itself
once the server answers (`useStuckPageReload`). When the lobby ends it moves to the lobby's results. What deserves a
full-screen takeover or a banner is decided in `helpers/tvHelpers.ts` (`celebrationFor`).

## Domain rules worth knowing

- **Picking** opens 30 minutes before puck drop and stays open until the game is final. The rules are defined once,
  on the server (`GameDto.PickingOpensUtc` / `IsPickingClosed` / `CanMembersRemovePicks`, `PickPermissions`), and
  sent to the client as facts. The client applies them only through `ClientApp/src/helpers/pickRules.ts`. Don't
  re-implement a pick rule in a component.
- **Picks wait for the server**: the UI shows them as pending until it confirms (`lobbyStore.makePicks`). Chat is the
  one optimistic action, and it rolls back on failure.
- **Bots** pick as soon as rosters are complete, before members can, so they never compete for players.
- **Drinks** only go to picks made before the goal happened (`PlayDto.HappenedUtc`: when a poll first saw it).
- **Goal corrections** are game events every lobby with the game hears about:

  | What happened | What the lobby sees |
  |---|---|
  | New goal | Drink awarded to each picker of the scorer |
  | Scorer changed | "Goal changed"; old scorer's drinks revoked; new scorer's pickers awarded |
  | Goal called back | "Goal removed"; the scorer's drinks revoked |
  | Time-only correction, renumbered play | Nothing |
  | Goal (or its scorer) missing from the feed while the score still counts it | Nothing: the goal is kept until the score drops (`GoalFeedGaps`) |
  | Called-back goal reinstated | Drink awarded again |

  A revoke is "drink invalidated" if the drink was already given to someone (it's kept, marked `Invalidated`, and no
  longer counts as the pick's drink for that goal), otherwise "drink revoked" (deleted).
  Every row is a separate event a participant needs, so a scorer change producing three lobby events is correct.
- **Rosters are sorted by season goals**, most first (`GameRosterSync`; `GoalCorrectionPipelineTests` asserts it).
  Code that indexes `team.Roster` by position, such as the bot pick fallbacks in `BotPicksReadyNotificationHandler`,
  relies on that order.
- **Banners without an achievement** (`AchievementId` null) are defaults everyone can choose at sign-up. Never attach
  one to an achievement; a new achievement needs new banner art (or ships with a title only).
- **Merging members**: a guest who loses their session (an incognito tab, a new phone) joins again under a new name.
  The host picks the duplicate's *Same person as…* and the spot the guest had before (`MergeLobbyMembersCommand`).
  The two spots swap logins and the duplicate is removed: the original keeps its name, picks and drinks on the new
  login, and the duplicate's picks are dropped (nothing is deleted). Only a guest's spot can move, never the host's or
  an account's (signing in brings an account's spot back), and only while the lobby is active.
- **Friends** are mutual and need an account (guests and bots can't have any). Adding someone who already asked you
  accepts their request; removing, declining and cancelling are the same call and tell nobody. A lobby member invites
  friends from the lobby's Share window (`SendLobbyInvitesCommand`); an invite waits in the friend's *Friends &
  Invites* page until they join, dismiss it, or the lobby ends. Nobody hears about a lobby they weren't invited to.
  Players find each other through *People you've played with* (accounts from shared lobbies) and friend links (a
  profile URL, `/u/<nickname>`). Profiles by nickname are public (`UserProfileDto`); a full account (`UserDto`, with
  email and settings) is only ever returned to its owner.
  Requests and invites push under the user's Friends setting, and the avatar menu badges what's waiting
  (`stores/friends.ts`, kept current by `useFriendsSync`).
- **Push notifications** go to every device a user has (`UserDevices`: one Firebase token each, with a readable
  description). The app registers its device on start, sign-in and sign-out, and forgets it before signing out.
  `IPushNotificationService` takes all of a user's tokens and removes devices Firebase says are gone. What a user hears
  in a lobby is decided by that lobby's notification settings for them.

## The client (`DraftPuck.Web/ClientApp`)

| Folder | What goes there |
|---|---|
| `views/` | Pages. They hold page state and wire things together; keep logic out of them. |
| `components/` | Reusable UI (`V*.vue`). |
| `stores/` | Pinia stores: `lobby`, `games`, `user`, `system`. Server data lives here. |
| `composables/` | Stateful behavior shared or pulled out of a page (`useLobbyConnection`, `useLobbyEvents`, ...). |
| `helpers/` | Pure functions: rules, formatting, templates. Easiest to test, so prefer them. |
| `services/` | One class per API controller, on top of `HttpService` (auth, token refresh, date parsing). |

Everything under `helpers/`, `stores/` and `composables/` has tests in a sibling `__tests__/` folder (Vitest).

## Adding a feature

1. **Server**: a folder under `Application/Features/<Area>/` with the command or query, its handler, and DTOs. Add a
   thin controller action in `Web/Features/<Area>/`.
2. **Data**: change the entity in `Domain`, configure it in `DraftPuckContext`, and add a migration
   (`dotnet tool restore` once, then `dotnet ef migrations add <Name> --project DraftPuck.Infrastructure
   --startup-project DraftPuck.Infrastructure`). The Web app applies migrations at startup,
   one replica at a time (EF Core's migration lock), and doesn't start if they fail.
3. **Follow-ups**: publish a notification and handle it, rather than growing the handler.
4. **Client**: a `services/` method, store state if several components need it, and logic in a helper or composable
   with tests.
5. **Tests**: handler tests in `DraftPuck.Tests/Application/<Area>/` against the real database (see the fixtures in
   `Support/`); client tests next to the code.
