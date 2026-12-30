# Third-party notices

Scabera Code Personal, version 0.6.2

Third-party software, fonts and icons retain their own licenses. The Scabera Personal Use License does not limit permissions those licenses grant. This notice grants no additional rights.

## Where to find the terms

On Mac, open the app bundle’s Contents/Resources folder to find the packaged documents.

| Material | Personal source tree | Packaged documents |
| --- | --- | --- |
| JavaScript, styles, icons and fonts | `package.json` and `package-lock.json` identify dependencies. After installation, each package's license files are in its directory under `node_modules/`. | `Dependency-Licenses.txt` contains the bundled packages' license texts and copyright notices. `SBOM.cdx.json` lists the package versions for that app. |
| Electron | `node_modules/electron/dist/LICENSE` after installation | `LICENSE-electron` |
| Chromium runtime credits, including Node.js, V8, FFmpeg and SwiftShader | `node_modules/electron/dist/LICENSES.chromium.html` after installation | `LICENSES.chromium.html` |

## Software and visual assets

This application uses Electron, React, React DOM, Scheduler, react-markdown and remark-gfm under the MIT License. The interface also includes styles from Tailwind CSS under MIT. The package notices cover supporting libraries, including `@ungap/structured-clone` under ISC.

Scabera Code runs JavaScript checks using QuickJS compiled to WebAssembly, with quickjs-emscripten-core and the @jitl single-file build. The package licenses include the MIT notices for Jake Teton-Landis, Fabrice Bellard and Charlie Gordon.

Lucide icons come from `lucide-react`. Its license file includes the ISC notice for Lucide Icons and Contributors and the MIT notice for the listed icons derived from Feather by Cole Bemis.

This application includes Poppins from Fontsource under the SIL Open Font License 1.1. Copyright 2020 The Poppins Project Authors (https://github.com/itfoundry/Poppins).

## Adapted Code skills

Scabera adapted 24 guides into editable prompts. The catalog in `skills/` identifies the selected files, revisions, authors and upstream digests. The bundled skill folder includes the following MIT licenses.

| Upstream project | Adaptations | License and file relative to the skill folder |
| --- | ---: | --- |
| Agent Skills, copyright 2025 Addy Osmani | 13 | MIT, `licenses/AddyOsmani-MIT.txt` |
| Skills, copyright 2026 Matt Pocock | 6 | MIT, `licenses/mattpocock-MIT.txt` |
| Superpowers, copyright 2025 Jesse Vincent | 5 | MIT, `licenses/obra-MIT.txt` |

## Separately supplied software and models

Model weights and local inference software such as Ollama, LM Studio, Unsloth Studio and llama.cpp are supplied separately. Their respective licenses and service terms apply. This application does not supply a model license or provider account.

The optional account connectors communicate with separately installed Codex, Claude Code, Antigravity and Vibe agents. Scabera includes no copies of those agents or their account credentials. Provider names identify compatible services.
