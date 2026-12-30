# Scabera Code skill library

Choose a skill, read its instructions, then use **Add to prompt**. The instructions appear in the composer. Edit them and include the relevant code, behavior or log excerpt before sending. Use a sanitized example in place of private data. Check your selected destination before sending to a cloud model.

The 24 skills are short, editable prompts. They cannot inspect a repository or run tests on your behalf. A model can propose a patch or write a test. You still need to run the check and inspect the result. For supported JavaScript answers, see [Check JavaScript](../docs/EDITION.md#check-javascript).

## Pick a starting point

| Task | Start with | Supply |
| --- | --- | --- |
| Design | API contract | A real caller, a successful example and a failure |
| Build | Implement a feature | The current behavior, relevant source and one acceptance case |
| Debug | Find the root cause | Expected and actual results, a reproduction and the first error |
| Review | Review a change | The diff, affected callers and constraints |
| Test | Regression tests | A failing example, target language and test style |
| Ship | Commit and release notes | A diff and the project’s release policy |

## Sources and changes

| Source | Adaptations | Scope | License supplied with this build |
| --- | ---: | --- | --- |
| [Addy Osmani, Agent Skills](https://github.com/AddyOsmani/agent-skills/tree/abeb209c43eb9fff62ab078d48c16d8d11d6257c/skills) | 13 | Interfaces, frontend implementation, code review, accessibility, migration, instrumentation, testing and delivery | [MIT, copyright 2025 Addy Osmani](licenses/AddyOsmani-MIT.txt) |
| [Matt Pocock, Skills](https://github.com/mattpocock/skills/tree/558baad362af1352fb24c7998d758ba15ed8d581/skills/engineering) | 6 | Domain modeling, module design, tickets, prototypes, triage and architecture | [MIT, copyright 2026 Matt Pocock](licenses/mattpocock-MIT.txt) |
| [Jesse Vincent, Superpowers](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195/skills) | 5 | Planning, debugging, test-driven development, review feedback and verification | [MIT, copyright 2025 Jesse Vincent](licenses/obra-MIT.txt) |

**Modification notice.** Scabera adapted each workflow into three short instructions and a deliverable for chat. The library excludes upstream executables, scripts, templates and tool configuration. Keep the included licenses and notices with any distributed copies of those materials.

Each entry in `catalog.json` records the upstream file at a fixed commit. **Copy source URL** gives you that link. The SHA-256 digest describes the original document. Scabera’s adapted text differs from that document.

## Verify the library

Run `node --test test/skills.test.mjs` for offline checks of structure, attribution and licenses. Set `SCABERA_VERIFY_SKILL_SOURCES=1` for that command to compare all 24 original Markdown files and three license texts against pinned digests on GitHub. This check reads public files without executing them or contacting a model.

Review new upstream revisions and their licenses before updating the catalog. Keep source links, hashes, notices and test fixtures in sync. The app does not fetch new prompts in the background.
