# Jarvis AI Office · 0.1.0 preview

Assign work to nine roles in a 3D office. Keep a local queue, request a text draft from a configured model, then review it yourself. English and Russian. [Русская инструкция](README.ru.md)

[Download ZIP](https://github.com/rooneyxxx30-sudo/jarvis-ai-office/archive/refs/heads/main.zip) · [Watch the 18-second demo](https://youtube.com/shorts/A6wCDw40UHs) · [Mobile preview](mobile.png) · [Report a bug](https://github.com/rooneyxxx30-sudo/jarvis-ai-office/issues/new)

![Nine roles in the 3D office and a local task board](office.png)

## Windows quick start

1. Install [Node.js](https://nodejs.org/en/download) 22 or 24. Download the ZIP above and extract all files.
2. Open the extracted project folder and double-click `start.cmd`. Leave the terminal open.
3. Open [Jarvis on this computer](http://127.0.0.1:8787). Select **EN** if needed.
4. Choose **Video editor**, enter a brief and click **Add task**. The queue works without an API key. For AI replies, see **Optional model calls** below.

Close the terminal to stop the server. If Windows cannot find Node.js, restart the terminal after installation and check `node --version`.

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

Choose a provider and click Run on a task. Only the selected task, role instruction and language go to that provider. A new run replaces the previous draft on success. OpenAI and DeepSeek use chat completions, Qwen uses the international DashScope endpoint, Claude uses Messages. Pick compatible models. Provider fees may apply. The included tests use mocked replies. Account access, regional availability and model support require live verification.

## Boundaries

- Single user on loopback only. No authentication. Never expose this server publicly. Keep .env private. Do not share API keys in issues.
- Tasks and drafts are stored unencrypted in this browser. Clearing site data removes them. Optional dictation may send audio to your browser's speech service.
- The scene and market displays are illustrative. Roles share a text-only workflow. No live trades, commands, background execution, video generation or publishing.
- Three.js and OrbitControls are bundled under public/vendor with their MIT license. Jarvis AI Office is released under the [MIT License](LICENSE).

## Development

The UI lives in public/app.js and public/office3d.js. The server allowlists static paths and provider endpoints. Run node --test test.mjs before proposing changes. Include steps, browser version and expected behavior with any bug report. Remove personal data from screenshots.
