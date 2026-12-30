# Scabera Code

**All your AI subscriptions and local models in one desktop app.**

Use ChatGPT, Claude, Gemini and Mistral alongside the models on your computer. Switch models in the same conversation. Choose whether the next model gets the recent messages or just your new prompt.

[Take the tour](https://code.scabera.com/) · [Run on Windows](#run-on-windows) · [Connect your subscriptions](#connect-your-subscriptions)

[![Qwen writes release notes and Llama suggests a title in the same local conversation](docs/images/switch.png)](https://code.scabera.com/#tour)

## Why I built Scabera Code

I started Scabera because I wanted all my AI models in one window. I already paid for subscriptions. I also had models sitting on my computer. Somehow, changing models still meant changing apps, copying messages and figuring out how much of each plan I had left.

Even finding a model I’d already downloaded was a pain. I could see it in Unsloth Studio. Why did I need to open Studio again just to use it somewhere else?

Now I can start a conversation with a local model, switch to Claude halfway through and come back to a model on my computer. The conversation stays in one place. I decide how much of it goes to Claude.

[The full story](https://maouhoub.com/insights/why-i-built-scabera-code/) · [Scabera](https://scabera.com/apps/code) · [More projects](https://maouhoub.com/work/#scabera-code) · [Scabera Marketing](https://github.com/KOTF-py/scabera-marketing)

[Free for personal, noncommercial use](#personal-use) · [License](LICENSE)

## Run on Windows

On **Windows x64**, install **Node.js 24** with npm. Clone this repository or extract the source ZIP. Open **Command Prompt** beside `package.json`.

```bat
npm ci
npm run build
npm start
```

`npm start` opens the desktop window, even without a model. Next time, run that command alone.

For local replies, run **Ollama** or **LM Studio** locally. With **Unsloth Studio’s llama.cpp runtime** installed, you can load a GGUF from the picker with Studio closed. Open **Model setup** in the model picker for installation and connection steps.

## Connect your subscriptions

![Scabera Code with Qwen selected and ChatGPT, Claude, Gemini, Mistral, Ollama, LM Studio and Unsloth Studio in the sidebar](docs/images/code.png)

AI replies can be incomplete, wrong or out of date. Check factual claims against independent sources before relying on them.

**Using Claude** requires a separate installation of Claude Code. Sign in there with your own account. Check `/status` in Claude Code and confirm the billing method in Scabera. A configured API key or gateway can take priority over a subscription. Check your [authentication settings](https://code.claude.com/docs/en/authentication#authentication-precedence) before sending. Your provider's terms and billing apply.

Choose **Connect subscriptions** on the home screen. Turn off **Local only** for this session and check the agents you use. Each person installs and signs in through their own tools.

| Account | Local client |
| --- | --- |
| ChatGPT | Codex |
| Claude | Claude Code |
| Google | Antigravity |
| Mistral | Vibe |

Access and billing depend on the client and your plan. **Usage & limits** shows what the provider reports. Check the recipients, history setting and possible overage charges before you press **Send** or **Enter**. Either sends the message immediately. [Connection and privacy details](docs/EDITION.md#connect-a-subscription)

## Switch models mid-conversation

Say you’ve been working through a problem locally. You want another take from Claude, but your earlier messages contain private notes.

1. Open the model picker with **Ctrl+M** and select a connected Claude model.
2. Turn off **Include previous messages**. Check that the composer says **Message only**, then type a self-contained question without the private details.
3. After the reply, turn **Local only** back on and pick a local model. Turn history back on to continue with the recent conversation.

Open **Usage & limits** to check the readings each provider shares. Claude reports limits with replies. Vibe doesn’t report plan limits. Each account keeps its own billing and allowance.

The [24 editable coding skills](skills/README.md) work with the same model picker. Open **Skill library**, choose a skill and edit the instructions before sending.

<details>
<summary>Test and package a private Windows build</summary>

Run `npm run typecheck` and `npm test`. Stage the unsigned ZIP outside the repository. For verification, use the actual `private-stage` path printed by the first command.

```bat
npm run stage:personal -- --out "D:\Scabera-builds"
npm run verify:personal -- "D:\Scabera-builds\Scabera-Code-0.6.2-EXAMPLE\private-stage"
```

</details>

[Windows guide and backups](docs/EDITION.md) · [Experimental Mac builds](docs/MAC.md) · [Source map](docs/SOURCE-SCOPE.md)

## Personal use

Source-available under the [Scabera Personal Use License 1.0](LICENSE). Study, run and privately modify it for individual, noncommercial use. See section 4 for sharing terms. Other uses require [separate written permission](mailto:reda@scabera.com).

[Third-party software and licenses](THIRD_PARTY_NOTICES.md)
