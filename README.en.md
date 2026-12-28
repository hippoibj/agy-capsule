<p align="center">
  <img src="agy-capsule/logo.svg" width="76" alt="" />
</p>

<h1 align="center">agy-capsule</h1>

<p align="center">
  <b>A quota bar for the Antigravity desktop composer.</b><br />See remaining Gemini and Claude / GPT quota and reset times without leaving the chat.
</p>

<p align="center">
  <a href="./README.md">中文</a> · <b>English</b> · <a href="#installation">Install</a> · <a href="#compared-with-upstream">Compared with upstream</a> · <a href="#quota">Features</a>
</p>

This repository is a slimmed fork of [Lumidarin/agy-capsule](https://github.com/Lumidarin/agy-capsule). `main` keeps the full upstream plugin. The slim build lives on `develop`, based on the desktop plugin around upstream 2.0.2, and keeps quota, reset countdowns, and Gemini reset updates.

It targets the **Antigravity desktop App**. Standalone IDE, the VS Code sidebar extension, and SSH remote windows are not supported.

## Compared with upstream

The comparison is against the full plugin on this repository’s `main` branch.

### Removed

- Context usage, cache hit rate, cache expiry alerts, and context overload alerts.
- Generation speed, speed effects, last request, turn metrics, session averages, compaction count, and session totals.
- Request failure alerts and first-token wait alerts.
- Enhanced model menu, effort slider, and custom model lists.
- Usage history, plan quota history, and quota JSON export.
- Launch panel, input pet, and Windows desktop pet.
- Footer Git branch, conversation timeline, bubble colors, and side-chat capsules.
- One-click update checks and the update capsule.
- The IDE extension, SSH remote forwarding, conversation database reads, and history scans.
- Upstream tests, promotional images, and demo assets.

### Kept

- Remaining 5-hour and weekly quota for each pool, plus reset times.
- Hiding quota when a Vertex AI pay-as-you-go account has no subscription pools.
- Hiding quota windows the host did not return; a measured 0% remaining is still shown.
- Gemini reset updates, with links to the original posts.
- The footer capsule still needs the local debugging port; the sidebar can explain and repair shortcuts.
- Separate settings and display languages: English, Simplified Chinese, and Traditional Chinese.
- Install, update, and uninstall scripts. Preferences survive updates and uninstalls.

### Changed

- The footer is quota-only: Gemini stays on the left; Claude / GPT appears on the right only when a Claude or GPT model is selected.
- The sidebar keeps only the Quota and Settings tabs.
- Default display language is Simplified Chinese; the quota indicator defaults to a bar; reset times default to 24-hour clock time.
- The pool matching the current model is highlighted by default.
- Gemini and Claude / GPT footer styles can be set separately.
- The plugin no longer reads local conversation databases or scans usage history.

### Added

- Visible refresh buttons in the footer and sidebar. If Gemini reset updates are on, the same action also refreshes announcements.
- A switch for reset countdowns in the footer.
- Weekly quota turns red when today’s weekly-quota burn reaches a set percentage.
- Custom colors for critical, warning, and normal ranges, plus red / yellow thresholds.
- A configurable refresh interval for Gemini reset updates; `0` means manual refresh only.

## Quota

The footer shows by default:

- **Gemini**: remaining 5-hour and weekly bars or percentages, plus reset countdowns. A specific Gemini pool is preferred when that model is selected; otherwise the main Gemini pool is used.
- **Claude / GPT**: shown on the right only while a Claude or GPT model is selected, and hidden after switching away. When the window is narrow, this group is collapsed first; Gemini and the refresh button stay visible.
- **Refresh**: reloads account quota immediately. If Gemini reset updates are enabled, announcements refresh too.

Hover or click the footer to open details for every pool, exact reset times, and today’s weekly-quota burn.

**Vertex AI (Google Cloud pay-as-you-go):** when the host returns no subscription quota and confirms the account uses Cloud pay-as-you-go billing, quota is hidden.

## Settings

Open **… → Extensions → agy-capsule** from the conversation header. Switch between **Quota** and **Settings**.

Quota defaults:

| Item | Default |
|---|---|
| Footer quota capsule | On |
| Sidebar quota view | On |
| Gemini footer style | Filled bar + % |
| Claude / GPT footer style | % only |
| Reset countdown in footer | On |
| Show Claude / GPT when selected | On |
| Hide unavailable windows | On |
| Highlight matched pool | On |
| Reset time format | 24-hour clock |
| Red alert | Remaining ≤ 20% |
| Yellow alert | Remaining < 60% |
| Daily weekly-quota burn alert | Turns weekly quota red after 20% burn today; `0` disables it |
| Detail indicator | Bar |
| Gemini reset updates | Off |
| Reset-update interval | 15 minutes; `0` means manual refresh only |

Appearance still covers font, footer size and weight, panel spacing, fade-in, shadow, and transparency. Language settings affect only this plugin, not Antigravity itself.

Preferences live in <code>~/.gemini/config/agy-capsule/settings.json</code> (<code>%USERPROFILE%\.gemini\config\agy-capsule\settings.json</code> on Windows). Updates and uninstalls keep this file.

Today’s weekly-quota burn is stored in `daily_weekly_usage.json` in the same folder, counted by local date and cleared on the next day.

## Performance

- Conversation databases are not read, and usage history is not scanned.
- Quota refresh follows whether the window is in use: about every 60 seconds, with longer waits after failures. Rate limiting pauses automatic refresh; manual refresh still works.
- While the sidebar is open it rereads the current quota from the plugin about every 5 seconds. Footer countdowns update locally every 15 seconds.

## Installation

The slim build is on the `develop` branch. `main` is still the full upstream plugin; do not install this version from `main`.

### Windows

Follow the [Windows installation guide](./docs/windows-install.md#english). To have an AI install it, send this to Antigravity:

```text
Please install agy-capsule for me following https://github.com/hippoibj/agy-capsule/blob/develop/docs/windows-install.md
```

### macOS

Follow the [macOS installation guide](./docs/macos-install.md#english). If you don't use Terminal, send this to Antigravity:

```text
Please install agy-capsule for me following https://github.com/hippoibj/agy-capsule/blob/develop/docs/macos-install.md
```

### Linux

Follow the [Linux installation guide](./docs/linux-install.md#english). To have an AI install it, send this to Antigravity:

```text
Please install agy-capsule for me following https://github.com/hippoibj/agy-capsule/blob/develop/docs/linux-install.md
```

### FAQ

> **The footer quota disappeared after an Antigravity update. Do I need to reinstall the plugin?**
> **No.** The footer disappears only when Antigravity starts without `--remote-debugging-port=0`. Quit Antigravity completely and reopen it from the shortcut or launcher that has the flag. The sidebar can still show quota.

## Contributing

Issues and pull requests are welcome. See the [contribution guide](./CONTRIBUTING.md#english).

## Origin and license

This slim build is based on [Lumidarin/agy-capsule](https://github.com/Lumidarin/agy-capsule) and keeps its MIT license. Upstream features, credits, and third-party artwork notes remain in the original repository. This branch no longer includes pets, the launch panel, usage history, or those assets.

The code is licensed under [MIT](./LICENSE).
