<img src="ui/brand.png" width="72" alt="Scabera hat">

# Scabera Code

Use your AI subscriptions and local models in one desktop app. Test code from several models against the same cases and let **Auto** use the results to choose a local model next time.

[Take the tour](https://code.scabera.com/) · [Run on Windows](#run-on-windows) · [Explore the engine](src/engine.mjs)

[Free for personal, noncommercial use](#personal-use) · [License](LICENSE)

[Scabera](https://scabera.com/apps/code) · [The story](https://maouhoub.com/insights/why-i-built-scabera-code/) · [More projects](https://maouhoub.com/work/#scabera-code) · [Scabera Marketing](https://github.com/KOTF-py/scabera-marketing)

## Why Scabera Code?

I wanted all my AI models in one window. I had a few subscriptions and a bunch of models on my computer. I wanted to see how much of each plan I had left and pick a local model whenever I liked.

Even finding a model I’d already downloaded was a pain. I could see it in Unsloth Studio. Why did I need to open Studio again just to use it somewhere else?

Scabera Code connects to the tools you’ve already installed. I can switch between local models and my subscriptions, check the limits each provider reports and decide exactly which reply to carry forward.

I also wanted to know which answers I could actually use. I asked two models to remove duplicate tags from an array. Both gave me plausible JavaScript. One returned another function where I needed an array.

![Scabera Code running the same three JavaScript checks on two local answers](docs/images/code.png)

*Qwen 3.5 4B passed all three checks on this prompt. Llama 3.2 1B passed none. This is one local run. A different question can give a different result.*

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

## Start with a skill

Open **Skill library** for [24 editable coding skills](skills/README.md). For example, choose **Find the root cause** and **Add to prompt**. Paste the smallest example that fails and describe what you expected. Edit the instructions before you send. The skill only sees what you include in the conversation.

## Check a solution

Select **Compare**, choose two models and send the same prompt to both.

> Write a single JavaScript function uniqueTags(tags) that removes duplicate strings from an array, preserving the first occurrence and the original order. Return only the synchronous function in one JavaScript code block, with no prose.

Open **Check JavaScript**. Paste these expressions and choose **Run checks**.

```js
JSON.stringify(uniqueTags(["js","css","js"])) === '["js","css"]'
uniqueTags([]).length === 0
uniqueTags(["X","x"]).length === 2
```

You can also load a [supported project test file](docs/EDITION.md#check-javascript). Choose **Continue from this reply** to keep one answer in the follow-up. **Agent activity** shows the context that went into each request.

## Choose a model automatically

Select **Auto** and type a prompt. Code suggests a local model based on the task, your ratings and prior checks. **Model memory** shows the evidence and lets you clear it. To get a second opinion, choose **Ask a cloud model**, review the text and pick a destination. Auto never escalates silently.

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
