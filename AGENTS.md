# AGENTS.md

## Project Identity

Project name: Discord Rally Timer

Purpose:
Discord Rally Timer is a specialized Discord bot for coordinating tightly timed rally launches in Whiteout Survival. Its job is to convert a set of rally leaders, in-game march durations, intended hit order, and configured hit spacing into a single shared countdown that tells coordinators when each rally should be launched.

Primary user experience:
- A coordinator enters rally setup data with slash commands.
- The bot computes a normalized launch schedule.
- The bot posts each leader's launch count in chat and plays a bundled spoken countdown in voice.
- The run can be stopped without losing the plan, or reset completely.

This repository is the implementation of that bot in TypeScript on Node.js.

## Current Product Goal

The current product goal is a reliable rally timing assistant for Discord voice chat with minimal setup friction.

The bot is optimized for:
- Fast setup through slash commands
- Per-guild isolated sessions
- Relative timing math instead of absolute wall-clock scheduling
- Audible voice cues for prep and launch moments
- Simple restartable operation without a database

The bot is not yet optimized for:
- Persistence across restarts
- Rich admin tooling
- Role-based access control
- Analytics or historical records
- High-fidelity mastered audio assets

## What The Bot Currently Supports

Implemented behavior:
- `/rally-setup`
  - Parses comma-separated leaders, march times, and hit order.
  - Supports configurable `seconds-diff`, default `1`, including `0` for same-second impacts.
  - Replies with a short spoken-countdown preview and the verified impact order.
- `/rally-start`
  - Requires a stored plan.
  - Requires the invoking user to be in a voice channel.
  - Posts each leader's launch count in chat.
  - Joins that voice channel and starts the spoken countdown.
- `/rally-stop`
  - Stops the active run.
  - Optional `reset:true` clears the stored setup.
- Per-guild in-memory session state.
- Relative rally timing plan generation.
- Continuous raw PCM voice playback through Discord.
- Bundled WAV countdown clip playback through an internal mixer.
- Completion and cleanup messaging in text channels.

Current constraints:
- One configured plan per guild.
- One running voice session per guild.
- State is lost when the process restarts.
- Countdown audio is shipped as bundled WAV assets.

## Core Domain Model

The central concept is a rally plan derived from user input.

Important terms:
- `marchSeconds`: in-game march duration for a rally.
- `hitOrder`: desired landing order, starting at 1.
- `secondsDiff`: configured seconds between each hit order; `0` means simultaneous impacts.
- `landingOffsetSeconds`: relative landing gap from the first hit.
- `launchOffsetSeconds`: `landingOffsetSeconds - marchSeconds`.
- `openAtCount`: how many seconds earlier than the latest required launch a leader must open.
- `rawCountdownStartCount`: the highest real launch count among the rallies.
- `spokenCountdownStartCount`: the rounded spoken countdown start, minimum `10`.
- `spokenCountdownClipStart`: the bundled clip actually used in voice, capped at `40`.
- `anchorSeconds`: the normalized shared countdown anchor used to turn negative launch offsets into positive runtime positions.
- `anchorOverheadSeconds`: extra configurable buffer added before the earliest required launch.
- `launchAtSecondsFromStart`: when the bot should fire the launch cue after the voice runtime begins.

Normalization strategy:
1. Parse all rallies.
2. Compute each rally's required launch offset relative to impact order.
3. Apply `secondsDiff` to determine the gap between successive impacts.
4. Find the earliest required launch.
5. Convert that earliest launch into a shared anchor.
6. Derive each rally's `openAtCount` from the latest required launch.
7. Choose the spoken countdown clip by rounding up to the nearest `5`, with minimum `10` and cap `40`.

This means the bot operates as a relative countdown engine, not as an absolute scheduler tied to a wall-clock time.

## Architecture Overview

The codebase is split into a few narrow layers:

### 1. Configuration layer
Files under `src/config/`

Responsibilities:
- Load and validate environment variables.
- Define audio constants such as sample rate, frame size, durations, and amplitudes.

Key files:
- `src/config/env.ts`
- `src/config/audio.ts`

### 2. Domain layer
Files under `src/domain/`

Responsibilities:
- Parse user rally setup input.
- Define typed rally structures.
- Build the normalized rally plan from parsed inputs.

Key files:
- `src/domain/rallyTypes.ts`
- `src/domain/parseRallySetup.ts`
- `src/domain/buildRallyPlan.ts`

This layer should remain pure and side-effect free.

### 3. Discord application layer
Files under `src/discord/`

Responsibilities:
- Register slash commands.
- Route interactions.
- Handle command-specific request/response behavior.
- Convert domain results into Discord messages and embeds.

Key files:
- `src/discord/registerCommands.ts`
- `src/discord/interactionRouter.ts`
- `src/discord/commands/rallySetup.ts`
- `src/discord/commands/rallyStart.ts`
- `src/discord/commands/rallyStop.ts`

### 4. Session layer
Files under `src/sessions/`

Responsibilities:
- Hold per-guild runtime state in memory.
- Track whether a guild is idle, configured, or running.

Key file:
- `src/sessions/guildSessionStore.ts`

This is intentionally simple and ephemeral in the current MVP.

### 5. Runtime scheduling layer
Files under `src/runtime/`

Responsibilities:
- Convert a rally plan into concrete prep and launch cue events.
- Fire the selected spoken countdown clip as the run progresses.

Key file:
- `src/runtime/countdownRunner.ts`

### 6. Voice/audio layer
Files under `src/voice/`

Responsibilities:
- Connect to Discord voice.
- Load bundled WAV countdown clips.
- Produce PCM cue samples when needed.
- Mix active PCM clips.
- Maintain a continuous stream for Discord playback.

Key files:
- `src/voice/voiceManager.ts`
- `src/voice/toneGenerator.ts`
- `src/voice/audioMixer.ts`
- `src/voice/continuousPcmStream.ts`

## Runtime Flow

High-level flow:
1. `src/index.ts` boots the Discord client.
2. On ready, the bot registers slash commands.
3. A user runs `/rally-setup`.
4. Input is parsed and validated in the domain layer.
5. A normalized `RallyPlan` is built.
6. The plan is stored in `GuildSessionStore` for that guild.
7. A user runs `/rally-start` from a voice channel.
8. `VoiceManager` joins voice, creates the audio player, mixer, stream, and runner.
9. `CountdownRunner` schedules the selected spoken countdown clip against the shared start time.
10. `ContinuousPcmStream` feeds PCM frames into Discord voice.
11. `AudioMixer` overlays the active countdown clip into each frame.
12. On natural completion or manual stop, the voice session is cleaned up and session state is updated.

## Important Design Decisions

### Decision: TypeScript + discord.js + @discordjs/voice
Reason:
- Strong Discord ecosystem support.
- Good slash-command support.
- Familiar Node deployment model.
- Adequate control over voice playback.

### Decision: Relative countdown instead of absolute scheduling
Reason:
- Rally coordination is fundamentally relative to hit timing, not to a wall-clock timestamp.
- Simpler mental model for users.
- Easier to normalize diverse march durations into one shared launch sequence.

### Decision: In-memory per-guild session storage
Reason:
- Keeps the MVP simple.
- Avoids introducing persistence before workflow and timing behavior are stable.

Tradeoff:
- State is lost on restart.

### Decision: Domain logic kept separate from Discord and voice layers
Reason:
- Parsing and schedule math are easier to test.
- Voice and Discord concerns can evolve independently.

### Decision: Bundled WAV countdown clips instead of synthesized launch tones
Reason:
- The new operator flow is based on spoken countdowns, not tone patterns.
- Bundled assets keep playback deterministic and offline.
- The existing mixer and PCM stream can already schedule arbitrary clips.

Tradeoff:
- Countdown audio is limited to the shipped clip set.
- If real launch counts exceed `40`, text and voice intentionally diverge because voice caps at `40..0`.

### Decision: Backpressure-driven PCM stream instead of timer-driven frame pushes
Reason:
- Earlier timer-driven streaming caused jitter and laggy audio in Discord.
- The current stream implementation uses a buffered `Readable` and supplies frames when requested by the pipeline.

This is an important historical decision. Do not revert to a `setInterval`-driven raw PCM push loop unless there is a strong measured reason.

### Decision: Soft limiting in the mixer
Reason:
- Overlapping tones can exceed full scale.
- Hard clipping sounded broken or glitchy.
- Soft limiting reduces audible distortion under overlap.

## Current Audio Implementation

Current audio behavior:
- The bot loads bundled WAV countdown clips from `assets/countdowns/`.
- Spoken countdown starts are rounded to `10`, `15`, `20`, `25`, `30`, `35`, or `40`.
- The mixer schedules one selected countdown clip per run.
- The stream now uses buffered backpressure rather than timer-driven pushes.
- Shorter `10..0` through `25..0` clips may be derived at load time from an available `30-to-0` PCM WAV asset.
- Countdown clip sources may be mono or stereo `16-bit` PCM WAV files and are resampled to `48 kHz` during load when needed.

Current quality expectations:
- Audio should be clear enough for voice coordination.
- Audio is not expected to sound like mastered media or premium prerecorded assets.

If future work targets alternative voices or more polished media-like sound, the recommended direction is:
- Swap the bundled WAV set for a better-recorded set.
- Preserve the existing scheduling and PCM transport model.

## File-Level Ownership Guide

Use this guide when changing behavior:
- Rally parsing or validation issues: `src/domain/parseRallySetup.ts`
- Anchor math or schedule normalization: `src/domain/buildRallyPlan.ts`
- Shared rally types: `src/domain/rallyTypes.ts`
- Slash command schema: `src/discord/registerCommands.ts`
- `/rally-setup` response behavior: `src/discord/commands/rallySetup.ts`
- `/rally-start` response behavior: `src/discord/commands/rallyStart.ts`
- `/rally-stop` behavior: `src/discord/commands/rallyStop.ts`
- Per-guild runtime state: `src/sessions/guildSessionStore.ts`
- Countdown clip scheduling over elapsed time: `src/runtime/countdownRunner.ts`
- Voice connection lifecycle: `src/voice/voiceManager.ts`
- Bundled clip loading: `src/voice/countdownClipLibrary.ts`
- Tone synthesis fallback: `src/voice/toneGenerator.ts`
- Mixing and limiting: `src/voice/audioMixer.ts`
- PCM stream transport behavior: `src/voice/continuousPcmStream.ts`

## Commands And Environment

Required runtime environment:
- `DISCORD_TOKEN`
- `DISCORD_CLIENT_ID`

Optional but strongly recommended during development:
- `DISCORD_GUILD_ID`
- `LOG_LEVEL`

NPM commands:
- `npm run dev` - watch mode for development
- `npm run build` - TypeScript compilation
- `npm start` - run built output from `dist/`
- `npm test` - run Vitest suite

Operational note:
- For realistic audio testing, prefer `npm start` after a clean build rather than `npm run dev`.
- If slash command definitions change, restart the bot so commands are re-registered.

## Testing Strategy

Automated coverage currently focuses on:
- Parsing valid and invalid rally setup input
- Schedule normalization math
- Session store lifecycle transitions

Tests live under `tests/` and use Vitest.

Current gap:
- There is no automated integration test for Discord voice playback quality.
- Audio quality regressions are currently judged by runtime behavior and code review.

## Known Limitations

Known product limitations:
- No persistence across restarts
- No role-based authorization model
- No admin inspection or status command beyond the current workflow
- No text-only fallback countdown mode
- No analytics or post-run history
- Audio is synthesized, not asset-based

Known technical limitations:
- `CountdownRunner` still uses interval-based polling to trigger cue scheduling. The current transport path is improved, but timer-based cue dispatch may still introduce some runtime jitter under load.
- Audio quality is adequate for coordination, not for polished media playback.
- The voice path is highly dependent on Discord transport behavior and host runtime stability.

## Expectations For Future Agents

When working on this repository:
- Preserve the separation between domain logic, Discord wiring, session state, runtime scheduling, and voice transport.
- Prefer fixing issues at the owning abstraction instead of layering workarounds in command handlers.
- Keep changes minimal and avoid redesigning unrelated parts of the bot.
- Maintain guild-scoped isolation.
- Be cautious with audio changes; louder does not always mean clearer.
- Prefer executable validation after code changes with `npm test` and `npm run build`.

If you are asked to improve audio quality, decide first which category the request belongs to:
- Transport quality issue: inspect `continuousPcmStream.ts`, mixer behavior, buffering, and scheduling jitter.
- Timbre or loudness issue: inspect `toneGenerator.ts` and `config/audio.ts`.
- Product-level cue quality request: consider moving to asset-based cue playback.

If you are asked to add persistence:
- Do not leak runtime-only voice state into persistence.
- Persist only the plan and related configuration, not transient Discord connection objects.

If you are asked to add new slash commands:
- Update registration in `src/discord/registerCommands.ts`.
- Add a handler under `src/discord/commands/`.
- Route it through `src/discord/interactionRouter.ts`.
- Update documentation in `README.md` and this file if the project contract changes.

## Source Of Truth Policy

This file is intended to be the project-level context document for AI agents and maintainers.

If behavior, architecture, or supported features materially change, update this file alongside the code change. In particular, update AGENTS.md when any of the following changes:
- Slash command surface area
- Rally plan data model
- Session persistence model
- Voice transport strategy
- Audio generation strategy
- Primary project goals or constraints
