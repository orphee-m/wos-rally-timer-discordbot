# Discord Rally Timer

Discord Rally Timer is a specialized Discord bot for coordinating tightly timed Whiteout Survival rally launches. It is built around a relative countdown model: you enter each leader's in-game march duration, desired hit order, and optional hit spacing, and the bot computes when each leader must launch.

The current implementation is a TypeScript Discord bot using `discord.js` and `@discordjs/voice`. It supports slash-command setup, per-leader launch-count messaging, bundled spoken countdown playback in voice, continuous audio streaming, and stop/reset controls.

## Current MVP Scope

Implemented now:

- `/rally-setup` to parse and validate rally leaders, march times, and hit order
- `/rally-start` to join the coordinator's voice channel, post each leader's launch count, and start the spoken countdown
- `/rally-stop` to stop the current run and optionally clear the stored setup
- Per-guild in-memory session state
- Relative T-minus schedule calculation
- Continuous PCM voice stream to reduce Discord audio clipping on first cue
- Bundled WAV countdown clips for spoken `10..0` through `40..0`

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

The bot computes each rally's launch point relative to the latest required launch, then publishes a launch count for each leader. Voice playback uses a bundled spoken countdown clip chosen from a fixed set.

Example:

- Hit #1: leader A, march `02:15`
- Hit #2: leader B, march `01:50`
- Hit #3: leader C, march `02:00`

The bot computes the exact launch count for each leader, posts those counts into chat on `/rally-start`, and then plays a spoken countdown clip in voice chat.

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
- `seconds-diff`: optional number of seconds between each impact order, defaults to `1`; use `0` for same-second impacts
Example:

```text
/rally-setup
leaders: @Vader, @Yoda, @Luke
times: 02:15, 02:00, 01:50
order: 1, 3, 2
seconds-diff: 1
```

How to interpret `order`:

- The first leader in `leaders` is `@Vader`
- The first time in `times` is `02:15`
- The first number in `order` is `1`, so Vader is the first impact
- Yoda has order `3`, so Yoda is the third impact
- Luke has order `2`, so Luke is the second impact
- `seconds-diff` controls how many seconds apart those impacts should be; `0` means they all land together

Validation rules:

- `leaders`, `times`, and `order` must contain the same number of comma-separated entries
- At least one leader is required
- `times` must be strict `MM:SS`
- Seconds must be below `60`
- `order` must be a unique sequence from `1` to the number of rallies

Successful output:

- The bot stores the plan in memory for the current guild
- The bot replies with an embed showing impact order, each rally's in-game march time, and the spoken countdown start that will be used in voice

### `/rally-start`

Starts the master clock for the current guild.

Behavior:

- Requires an existing setup from `/rally-setup`
- Requires the user who runs the command to already be in a voice channel
- Bot joins that voice channel
- Bot posts each leader's `open at count N` instruction in the text channel
- Bot starts a continuous voice stream and plays one bundled spoken countdown clip
- Bot replies with the real launch count range and the spoken countdown range when they differ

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
6. Listen for the spoken countdown and match launches to the posted counts.
7. If you need to cancel without losing the plan, run `/rally-stop`.
8. If the rally is over and you want a clean slate, run `/rally-stop reset:true`.

## Audio Behavior

The bot now uses bundled spoken WAV countdown clips rather than synthesized prep and launch tones.

Current behavior:

- A continuous voice stream is maintained while a run is active
- The bot chooses one bundled spoken countdown clip from `10..0`, `15..0`, `20..0`, `25..0`, `30..0`, `35..0`, or `40..0`
- Spoken countdown start is rounded up to the nearest `5`, with a minimum of `10`
- If the real launch spread exceeds `40`, chat still shows the real launch counts while voice caps at the `40..0` clip
- Countdown clips are stored as WAV assets and converted to the PCM shape expected by the mixer at load time
- If exact `10..0`, `15..0`, `20..0`, or `25..0` assets are missing, the loader can derive them from any available `*30-to-0.wav` PCM asset
- Countdown clip sources may be mono or stereo `16-bit` PCM WAV files; non-`48000 Hz` sources are resampled to `48000 Hz` when loaded
- `35..0` and `40..0` still require their own assets if those countdown starts are needed

Generate or refresh the bundled countdown clips with:

```powershell
npm run generate:countdown-clips
```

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
- `src/voice`: voice connection, PCM stream, countdown clip loading, tone generation, and mixing
- `src/runtime/countdownRunner.ts`: schedules the chosen spoken countdown clip against the master timer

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