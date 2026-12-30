# Scabera Code 0.6.2

Bring your AI subscriptions and local models together in one desktop app. Switch models in the same conversation and choose whether to include recent messages. Install a local runtime or sign in with your own account through a supported agent.

## Personal use

The Scabera Personal Use License 1.0 covers the original materials for individual, noncommercial use. You may study, build, run and privately modify them. Section 4 covers sharing, including rights granted through a hosting platform. For professional, client, organizational or revenue-generating work, obtain a separate written license from reda@scabera.com.

Read `LICENSE` in the source or `LICENSE-Scabera` beside the packaged documents. **About & license** shows the terms offline. `SOURCE-SCOPE.md` maps the source. `THIRD_PARTY_NOTICES.md` lists materials with their own terms.

## Start on Windows

Use Windows x64, Node.js 24 and npm. From Command Prompt in the folder containing `package.json`, run each line in order.

```bat
npm ci
npm run build
npm start
```

You can launch the window before setting up a model. Run `npm start` to reopen it. Repeat the install and build after updating the source. If the Electron runtime is missing, run `node node_modules/electron/install.js` and try again. The initial install can download dependencies and Electron.

## Connect a model

Start a trusted local server in Ollama or LM Studio with a model available. In the app, open the model picker with Ctrl+M and select the model.

For direct GGUF loading on Windows, install Unsloth Studio’s llama.cpp runtime. Open the **Unsloth Studio** section and use **Load** beside a local file. You can leave the Studio window closed. The app looks in the installation folder. A generic `llama-server` on your PATH is insufficient.

For guided setup, open **Model setup** in the model picker. After connecting a model, return to your original draft.

During a request, the activity view distinguishes waiting in line, waiting for the local server and receiving text. Some providers also signal processing before returning visible text. The timer measures elapsed time. You can stop a run at any point.

Scabera starts in **Local only** mode. Check each local server’s logging and forwarding settings before sharing private text. A local endpoint can still send data elsewhere. See `docs/MAC.md` in the source for experimental Mac builds.

## Connect a subscription

1. Install a supported command-line agent. Sign in through the agent itself. A web or desktop login may be separate. Restart Scabera after installation.
2. Open **Providers**. Turn off **Local only** for this session. Choose **Check** beside an agent. The check can contact its service for account, model or usage details. It sends no chat message.
3. Choose **Browse models** and select an available model. Check the recipients and history setting before pressing **Send** or **Enter**. The message goes directly to your selections. The message includes any file text inserted into the composer. History can include earlier replies from other providers.
4. Open **Usage & limits** to see available readings. **Check sign-in** verifies a connection. **Refresh limits** requests usage only from connections that support a direct read. Turning **Local only** back on clears cloud choices. New launches start with cloud access off.

| Account | Local agent | What to expect |
| --- | --- | --- |
| ChatGPT | Codex, `codex` | Sign in with ChatGPT. Scabera checks the account type and asks Codex for its model list and usage windows. |
| Claude | Claude Code, `claude` | Sign in through the installed Claude Code client. It can use your eligible subscription, configured API key or supported provider. Check the billing label. Plan limits come from replies. **Open Claude usage** uses the account signed in to your browser. |
| Google | Antigravity, `agy` | The agent lists model options. Usage windows refer to the Antigravity plan. |
| Mistral | Vibe, `vibe-acp` | Check the selected model, access and billing in Vibe. Scabera does not receive plan limits from Vibe. |

Availability and charges depend on your account, installed agent, model and provider settings. Check for paid overages or usage credits before sending. A model in the picker does not guarantee access or included usage. Each agent handles its own login, settings and retention. Scabera starts requests in temporary working directories and declines agent requests for tools. Review the agent’s configuration and permissions before use.

Scabera stores a small Claude usage cache in the profile. It contains a hashed account identifier, reported percentages, observation times and reset times. It excludes credentials and messages. Readings are restored only for the same verified account before reset. This cache is separate from the protected conversation backup.

## Check JavaScript

Choose **Check JavaScript** on a completed reply or comparison. Paste one boolean expression per line or choose **Load checks** for a text file. For a project test, ask every model for a standalone ES module with the same exports.

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import {uniqueTags} from './tags.js'

test('keeps the first occurrence', () => {
  assert.deepEqual(uniqueTags(['js', 'css', 'js']), ['js', 'css'])
})
```

Code implements a small synchronous subset of node:test and node:assert/strict in QuickJS. One relative .js or .mjs import refers to the candidate code in memory. Scabera never opens that path. The solution must be plain JavaScript or a single JavaScript code block. Dependencies, asynchronous tests, build commands and whole project suites are unsupported. Each case runs in a fresh guest context with a 16 MiB heap and a 250 ms budget. The worker stops after five seconds. Use up to twelve checks and 12,000 characters in total. A pass covers only the supplied checks.

## Auto and model memory

Auto detects a task from keywords in the prompt. It considers the local server models and already loaded GGUF files. It ranks models by (positive results + 1) divided by (rated or tested replies + 2) for that task. Ties favor a coding model for code tasks, then your selection. With little evidence, it identifies the choice as a starting point. Switch to Chat to choose manually.

The most recent rating or test result counts once per reply. A test result is positive if every case passes. An unsupported test file leaves the previous rating alone. Checks and results are saved in protected history and included in its backups. Remove a chat to remove its evidence, or clear all ratings and checks in **Model memory**. No training or background requests take place.

**Ask a cloud model** lets you review and edit the last question, including inserted files, before sending it to one connected provider. This action excludes other replies and saved checks.

## Chat and compare

- **Chat.** Press Ctrl+N for a new conversation and Ctrl+M for the model picker. Type a question and press Enter. Shift+Enter starts a new line. The sun or moon changes the theme.
- **Compare.** Choose two to six available models and send one message. Local models take turns to limit memory use. Selected cloud requests can run in parallel. Each reply has its own status. Choose **Continue from this reply** on one completed answer to follow that answer in Chat. Use **Agent activity** to check the context included in your follow-up. Stop a run if you need to change the question.
- **Inspect.** Open **Agent activity** to see a request, included context, timing and progress. To compare raw formatting, copy each reply into a text editor. The copy button preserves Markdown characters the chat view may render as formatting.
- **Find a chat.** Press Ctrl+K to search. In a follow-up, the history control switches between recent context and the current prompt alone. Recent context can contain up to 16 completed messages within 24,000 characters, including earlier turns in the selected conversation.

### Text attachments

The paperclip inserts a supported text or code file into your draft. Read it before sending. Remove any credentials or private details. The attachment limit is 55,000 bytes. Message and inserted text together must fit within 64,000 characters. For a small reproducible test, attach only the relevant lines.

## History and backups

Use separate operating system accounts for separate people. Your Windows account or Mac login Keychain protects the key for saved conversation text and traces. Identifiers, dates, model names, state and some preferences stay visible. Clipboard copies and exported text are outside this protection.

An older `history.sqlite` can remain as an unencrypted recovery copy after migration. Keep it private. Never replace or delete `history.key` to troubleshoot startup. Deleting a chat leaves previous backups and recovery copies intact.

Save your work, open **History & backups** and choose a private folder on a local disk. A backup includes the current protected database, `history.key` and a checksum manifest. It also includes minimal `Local State` key settings on Windows. The Mac Keychain entry stays on the Mac. Unsaved text, earlier recovery files, exports and model files are excluded.

### Restore on Windows

Use a trusted backup, the same computer, operating system, user account and application. Checksums detect accidental damage. Backups cannot move across platforms. For Mac recovery, see `docs/MAC.md` in the source.

Quit the app. In the prepared source folder, replace these example paths with absolute paths. The destination folder must be new, outside the backup, with an existing parent.

```bat
node scripts/restore-backup.mjs "D:\Backups\Scabera-code-backup-EXAMPLE" "D:\Restored code"
npm start -- --user-data-dir="D:\Restored code"
```

Check the restored records. Launching without the argument opens the original profile. Keep the two sets of files and keys separate.

## Check and package on Windows

From the same source folder after `npm ci`, run the checks. Choose an absolute staging folder outside the repository.

```bat
npm run typecheck
npm test
npm run stage:personal -- --out "D:\Scabera-builds"
```

Copy the full `private-stage` directory path printed by the packager. Replace the example path below with that directory.

```bat
npm run verify:personal -- "D:\Scabera-builds\Scabera-Code-0.6.2-EXAMPLE\private-stage"
```

The default staging command produces an unsigned private ZIP. The verifier checks the staged files, archive, credits and license. Adding `--production` checks distribution prerequisites, including an approved Windows signature and independently approved license and checksum file digests. A successful private check alone does not clear a package for distribution.

### Use a private test ZIP

Extract the entire ZIP into its own folder. Keep `Scabera Code.exe` beside its resources. Check the version and license in the app. If Windows reports a security warning, stop and check the package with its supplier.

Before upgrading, save your work, back up your history and quit. Extract the update into a fresh folder and keep the previous one until your history opens. Avoid opening a migrated profile with an older app. For recovery, use the matching old app with a restored copy of its backup.

To remove a portable copy, close it and remove its program folder and shortcuts. This leaves your profile, backups, models and exports on disk. Keep the profile key with any history you intend to use again.
