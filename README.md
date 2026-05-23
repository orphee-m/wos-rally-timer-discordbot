# Discord Rally Timer

Discord Rally Timer is a specialized Discord bot for coordinating tightly timed Whiteout Survival rally launches. It is built around a relative countdown model: you enter each leader's in-game march duration and desired hit order, and the bot computes when each leader must launch so impacts land one second apart.

The current implementation is a TypeScript Discord bot using `discord.js` and `@discordjs/voice`. It supports slash-command setup, voice-channel countdown playback, continuous audio streaming, overlapping launch tones, and stop/reset controls.

## Current MVP Scope

Implemented now:

- `/rally-setup` to parse and validate rally leaders, march times, and hit order
- `/rally-start` to join the coordinator's voice channel and start the master clock
- `/rally-stop` to stop the current run and optionally clear the stored setup
- Per-guild in-memory session state
- Relative T-minus schedule calculation
- Continuous PCM voice stream to reduce Discord audio clipping on first cue
- Overlapping synthesized tones so one launch cue does not cut off another

Not implemented yet:

- Persistent storage across restarts
- Multi-guild administration tools
- Rich admin permissions or role gating
- Web dashboard or text-based countdown fallback
- Advanced post-run logs, history, or analytics

## How The Timing Model Works

For each rally:

- `marchSeconds` is the in-game march duration
- `landingOffsetSeconds` is the desired impact gap from the first hit
- `launchOffsetSeconds = landingOffsetSeconds - marchSeconds`

The bot finds the earliest required launch among all rallies and uses that as the shared countdown anchor. Every other launch time is shifted relative to that anchor so the voice countdown can be run from a single master start.

Example:

- Hit #1: leader A, march `02:15`
- Hit #2: leader B, march `01:50`
- Hit #3: leader C, march `02:00`

The bot computes the exact launch moment for each leader and then plays prep ticks and slot-specific tones inside voice chat at the right moments.

## Requirements

- Node.js 22 or newer
- npm 10 or newer
- A Discord application with a bot user
- A Discord server where you can install slash commands and invite the bot
- A voice channel for rally coordination

## Installation

Clone the repository and install dependencies:

```powershell
npm install
```

## Environment Variables

Create a local `.env` file in the project root.

Example:

```env
DISCORD_TOKEN=your_bot_token_here
DISCORD_CLIENT_ID=your_application_client_id_here
DISCORD_GUILD_ID=your_test_guild_id_here
LOG_LEVEL=info
```

Variable details:

- `DISCORD_TOKEN`: bot token from the Discord Developer Portal
- `DISCORD_CLIENT_ID`: application ID from the Discord Developer Portal
- `DISCORD_GUILD_ID`: optional, but strongly recommended during development so slash commands register instantly in one guild instead of globally
- `LOG_LEVEL`: currently parsed and stored for future logging improvements

## Discord Application Setup

In the Discord Developer Portal:

1. Create a new application.
2. Add a bot user to the application.
3. Copy the bot token into `DISCORD_TOKEN`.
4. Copy the application ID into `DISCORD_CLIENT_ID`.
5. Enable the bot in your target server using an OAuth2 invite URL.

Recommended bot scopes:

- `bot`
- `applications.commands`

Recommended bot permissions:

- View Channels
- Send Messages
- Embed Links
- Connect
- Speak
- Use Application Commands

The bot code currently requests these gateway intents:

- `Guilds`
- `GuildVoiceStates`

## Running The Bot

Development mode:

```powershell
npm run dev
```

Build the project:

```powershell
npm run build
```

Run the built output:

```powershell
npm start
```

Run tests:

```powershell
npm test
```

On startup, the bot logs in and registers slash commands. If `DISCORD_GUILD_ID` is set, commands are registered to that guild. Otherwise they are registered globally, which can take longer to appear.

## Slash Commands

### `/rally-setup`

Configures the full rally plan for the current guild.

Arguments:

- `leaders`: comma-separated labels for each rally leader
- `times`: comma-separated march durations in strict `MM:SS` format
- `order`: comma-separated integer sequence that defines hit order
- `anchor-overhead`: optional extra seconds added before the earliest required launch, defaults to `10`
- `sound-profile`: optional cue style, one of `pulse`, `alarm`, or `bell`

Example:

```text
/rally-setup
leaders: @Vader, @Yoda, @Luke
times: 02:15, 02:00, 01:50
order: 1, 3, 2
anchor-overhead: 10
sound-profile: pulse
```

How to interpret `order`:

- The first leader in `leaders` is `@Vader`
- The first time in `times` is `02:15`
- The first number in `order` is `1`, so Vader is the first impact
- Yoda has order `3`, so Yoda is the third impact
- Luke has order `2`, so Luke is the second impact

Validation rules:

- `leaders`, `times`, and `order` must contain the same number of comma-separated entries
- At least one leader is required
- `times` must be strict `MM:SS`
- Seconds must be below `60`
- `order` must be a unique sequence from `1` to the number of rallies

Successful output:

- The bot stores the plan in memory for the current guild
- The bot replies with an embed showing impact order, configured anchor overhead, selected sound profile, and each rally's in-game march time

### `/rally-start`

Starts the master clock for the current guild.

Behavior:

- Requires an existing setup from `/rally-setup`
- Requires the user who runs the command to already be in a voice channel
- Bot joins that voice channel
- Bot starts a continuous voice stream and schedules louder prep cues and launch tones
- Bot replies with the earliest launch anchor as `T-x`, including configured overhead and active sound profile

Failure cases:

- If no plan exists, the bot replies: `Run /rally-setup before starting the master clock.`
- If the user is not in voice, the bot replies: `Join a voice channel before using /rally-start.`
- If a session is already active, startup is rejected

### `/rally-stop`

Stops the active rally session for the current guild.

Options:

- `reset`: optional boolean, defaults to `false`

Behavior when `reset=false`:

- Stops voice playback if a rally is running
- Keeps the configured setup in memory so you can run `/rally-start` again without re-entering inputs

Behavior when `reset=true`:

- Stops voice playback if a rally is running
- Clears the stored setup entirely
- Returns the guild session to idle state

Examples:

```text
/rally-stop
```

```text
/rally-stop reset:true
```

Possible responses:

- `Rally master clock stopped. Voice playback ended and the current setup remains available.`
- `Rally session reset. Voice playback stopped and the stored setup was cleared.`
- `No master clock was running. The current setup remains available for /rally-start.`

## Recommended Operating Flow

1. Open a rally coordination text channel.
2. Join the target voice channel with the coordinator account.
3. Run `/rally-setup` with all leaders, march times, and desired hit order.
4. Review the embed to confirm the impact sequence is correct.
5. Run `/rally-start` from the same guild while you are still in voice.
6. Listen for the selected prep and launch cue profile.
7. If you need to cancel without losing the plan, run `/rally-stop`.
8. If the rally is over and you want a clean slate, run `/rally-stop reset:true`.

## Audio Behavior

The bot uses synthesized PCM audio rather than external sound files.

Current behavior:

- A continuous voice stream is maintained while a run is active
- Prep cues are scheduled at T-3, T-2, and T-1 for each rally when those times exist
- Launch cues use brighter slot-based frequencies mapped by impact position
- The mixer allows overlapping tones so a later cue does not interrupt an earlier one
- Each run uses one configurable sound profile across all cues

Available sound profiles:

- `pulse`: the default high-contrast pulsed cue, built to cut through voice chat
- `alarm`: a sharper sweeping alert tone for maximum urgency
- `bell`: a chime-like tone with a longer decay that is easier to distinguish by ear

Current slot-frequency palette:

- Slot 1: `440 Hz`
- Slot 2: `880 Hz`
- Slot 3: `1200 Hz`
- Slot 4: `1480 Hz`
- Slot 5: `1760 Hz`
- Slot 6: `1980 Hz`

These values are currently hard-coded and tuned for clearer playback in Discord voice.

## Session Model

The bot currently stores session state in memory only.

Important implications:

- One configured session per guild
- One running voice session per guild
- Restarting the bot clears all configured rally data
- There is no database or disk persistence yet

Session states:

- `idle`: no setup is stored
- `configured`: a setup exists and is ready to start
- `running`: a rally is actively playing in voice

## Runtime Cleanup Messaging

When a rally completes naturally, the bot posts a completion message in the text channel where `/rally-start` was run.

Current completion message:

```text
Rally master clock completed. Voice playback stopped and the session is ready for another /rally-start.
```

Manual stop and reset responses are returned directly to the slash command user.

## Project Structure

```text
.
├── src
│   ├── config
│   ├── discord
│   ├── domain
│   ├── runtime
│   ├── sessions
│   └── voice
├── tests
│   ├── domain
│   └── sessions
├── .env.example
├── package.json
├── tsconfig.json
└── vitest.config.ts
```

Key modules:

- `src/domain/parseRallySetup.ts`: input parsing and validation
- `src/domain/buildRallyPlan.ts`: relative timing math and normalized schedule generation
- `src/discord/commands`: slash command handlers
- `src/sessions/guildSessionStore.ts`: in-memory per-guild state
- `src/voice`: voice connection, PCM stream, tone generation, and mixing
- `src/runtime/countdownRunner.ts`: schedules prep and launch cues against a master timer

## Testing

Current automated tests cover:

- Parsing valid rally setup inputs
- Rejecting invalid `MM:SS` and invalid order values
- Relative schedule normalization logic
- Session configure, start, stop, and reset transitions

Run them with:

```powershell
npm test
```

## Troubleshooting

### Commands do not appear in Discord

Check the following:

- `DISCORD_TOKEN` is valid
- `DISCORD_CLIENT_ID` is correct
- The bot is invited with `applications.commands`
- If using global registration, allow time for propagation
- For faster development, set `DISCORD_GUILD_ID`

### `/rally-start` says to run setup first

This means no valid plan is currently stored for that guild. Run `/rally-setup` again.

### `/rally-start` says to join a voice channel

The user invoking the command must already be connected to a voice channel.

### Voice playback fails to start

Possible causes:

- Missing channel permissions to connect or speak
- Discord voice/network issues on the host machine
- Optional native crypto/voice dependencies may be needed in some environments

If voice transport fails on your machine, try installing one of the common optional voice dependencies:

```powershell
npm install sodium-native
```

If native builds are a problem, try:

```powershell
npm install tweetnacl
```

### The bot forgets the setup after restart

This is expected in the current MVP. Sessions are stored in memory only.

## Known Limitations

- No persistence across process restarts
- No permission gating by Discord role
- No pause or resume behavior
- No separate admin command for inspecting the current stored plan
- No live drift telemetry or calibration report

## Development Notes

This project currently uses:

- TypeScript
- `discord.js`
- `@discordjs/voice`
- `dotenv`
- `zod`
- `vitest`

Useful scripts:

```powershell
npm run dev
npm run build
npm start
npm test
```

## Roadmap Ideas

- Add a `/rally-status` command to inspect the stored setup and current runtime state
- Add persistence for saved plans
- Add role-based access control for coordinators
- Add per-guild saved defaults for tone profile and anchor overhead
- Add a dry-run or local audio simulation mode
- Add richer completion reporting and schedule summaries

## License

This repository currently uses the ISC license as declared in `package.json`.