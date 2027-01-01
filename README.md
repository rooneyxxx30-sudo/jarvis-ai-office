# Jarvis AI Office · 0.2.0 preview

Assign work to nine roles in a 3D office. Keep a local queue, request a text draft from a configured model, then review it yourself. English and Russian. [Русская инструкция](README.ru.md)

[Download ZIP](https://github.com/rooneyxxx30-sudo/jarvis-ai-office/archive/refs/heads/main.zip) · [Watch the 0.1 demo](https://youtube.com/shorts/A6wCDw40UHs) · [Mobile preview](mobile.png) · [Report a bug](https://github.com/rooneyxxx30-sudo/jarvis-ai-office/issues/new)

![Nine roles in the 3D office and a local task board](office.png)

## Windows x64 quick start

1. Download the ZIP above and extract all files.
2. Double-click `start.cmd` in the extracted folder. It uses a standard Program Files install of Node.js 22+ or downloads a portable Node.js 24.24.0 executable from nodejs.org to `%LOCALAPPDATA%\JarvisOffice` and verifies its SHA-256 before launch. The first download requires internet and PowerShell. No changes to PATH.
3. Keep the terminal open. If the browser does not launch, open [Jarvis](http://127.0.0.1:8787) on the same computer. Choose EN. Close the terminal to stop.

## Try a workflow

- Type **Jarvis, video editor, draft a 30-second script on solar power** and click Add task. Or tap Voice in a supported browser, say the same command, review it and add the task. Speech input is push-to-talk. It never starts a model request.
- Select a role and open Details for its current brief, status and reply. Each desk has three monitors. Amber indicates pending tasks, mint indicates a running model request.
- For local AI, install [Ollama](https://ollama.com/download) separately, run a model locally and press ↻. For example, run `ollama run qwen2.5:0.5b` once to download a small model. Keep Ollama running on 127.0.0.1:11434. Choose the installed model and click Run on a task. No paid service key is required for local inference. Check your model license. The first model download uses internet and disk space.
- Click Hand off on a reply to copy up to 4,000 characters into an editable draft. Select the next agent, adjust the instructions, then add and run the new task yourself.
- Without a model, choose Video editor, paste a finished script into the input, choose 5–180 seconds and click SRT. This generates a draft subtitle file using text length. Check timings against the recording. No audio or video is uploaded.

## Run from a terminal

Install Node.js 22 or 24. Extract the archive and run these commands from the folder containing server.mjs. No package install is needed.

```sh
node --test test.mjs
node server.mjs
```

Open http://127.0.0.1:8787 in a WebGL 2 browser on the same computer. Click EN to change language. Pick a room or choose an agent from the menu. Add a task. Try “Draft a 30-second video about a helpful AI feature.” Mark it done, reload and reopen it. Drag to orbit. Use the home icon to return to all rooms. The list works without WebGL.

## Optional model calls

Copy .env.example to .env. Fill one KEY and MODEL pair with your own API key and model ID. Stop the server with Ctrl+C and restart with the following command.

```sh
node --env-file=.env server.mjs
```

Choose a provider and click Run on a task. Only the selected task, role instruction and language go to that provider. A new run replaces the previous draft on success. OpenAI and DeepSeek use chat completions, Qwen uses the international DashScope endpoint, Claude uses Messages. Pick compatible models. Provider fees may apply. The included tests use mocked replies for local and cloud models. Account access, regional availability and model support require live verification.

## Boundaries

- Single user on loopback only. No authentication. Never expose this server publicly. Keep .env private. Do not share API keys in issues.
- Tasks and drafts are stored unencrypted in this browser. Clearing site data removes them. Optional dictation may send audio to your browser's speech service.
- Animation is illustrative. Task text appears on the monitors. Roles share a text-only workflow. No live trades, commands, background execution, video generation or publishing.
- Three.js and OrbitControls are bundled under public/vendor with their MIT license. Jarvis AI Office is released under the [MIT License](LICENSE).

## Development

The UI lives in public/app.js and public/office3d.js. The server allowlists static paths and provider endpoints. Run node --test test.mjs before proposing changes. Include steps, browser version and expected behavior with any bug report. Remove personal data from screenshots.
