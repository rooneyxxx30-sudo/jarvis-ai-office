# Jarvis AI Office · 0.4.1 preview

Give Jarvis a brief in a 3D office with nine robots. Review the suggested team and let the robots pass their drafts along until the final review. English and Russian. [Русская инструкция](README.ru.md)

[Download ZIP](https://github.com/rooneyxxx30-sudo/jarvis-ai-office/archive/refs/heads/main.zip) · [Watch the 0.1 demo](https://youtube.com/shorts/A6wCDw40UHs) · [Mobile preview](mobile.png) · [Report a bug](https://github.com/rooneyxxx30-sudo/jarvis-ai-office/issues/new)

![Nine roles in the 3D office and a local task board](office.png)

## Windows x64 quick start

1. Download the ZIP above and extract all files.
2. Double-click `start.cmd` in the extracted folder. It uses a standard Program Files install of Node.js 22+ or downloads a portable Node.js 24.24.0 executable from nodejs.org to `%LOCALAPPDATA%\JarvisOffice` and verifies its SHA-256 before launch. The first download requires internet and PowerShell. No changes to PATH.
3. Keep the terminal open. If the browser does not launch, open [Jarvis](http://127.0.0.1:8787) on the same computer. Choose EN. Close the terminal to stop.

## Trading · DEMO

Click **Trading · DEMO** to replay BTC/USD, ETH/USD, SOL/USD or EUR/USD. This reads public 15-minute OHLC data from Kraken with a Coinbase fallback for crypto pairs. No exchange keys, orders, broker connections, signals from webhooks or live trading. Refresh runs once a minute while the panel is open and visible. View the source and UTC window before interpreting a chart. Candle times denote interval starts. The trader's middle monitor retains the last chart snapshot after closing the desk.

- Each symbol has its own rolling replay of the available history and starts with USD 10,000 in virtual equity. This is not a persistent portfolio. The chart shows the latest 44 or 96 candles. The journal covers the full window with 60 warm-up bars. Switching data sources can change the time window and results.
- Long and short entries combine EMA 9/21/50, RSI 14, MACD histogram, distance to EMA 21 below 0.8% and an ATR filter. Signals use closed bars and simulated entries use the next open. Sizing uses 0.5% nominal risk with a 20% position cap. Stop distance is 1.5 ATR bounded to 0.3–5% of entry, target 3 ATR. One position, ten entries per UTC day, three bars of cooldown and a 2% daily drawdown trigger from day-start equity to suspend entries.
- Costs assume 0.05% fees and 0.02% slippage per side. Gaps through a stop use the open. If both levels are touched, stop takes priority after open checks. Marked equity includes open exposure. No borrowing costs, funding or guaranteed execution. All results are hypothetical.
- **CSV** exports closed simulated trades. **Draft for trader** copies summary metrics into the editor for optional review. No model request is made by opening the desk or preparing the draft.

## Jarvis · automatic handoffs in 0.4.0

1. Click **Jarvis** and type or dictate a brief. Try “Prepare a 30-second video about local AI.” Keyword rules suggest two or three roles locally. Video projects use Analyst → Video editor → Social media. Use **Team** instead to choose roles yourself or review every step.
2. Click **Create plan**. This makes no model request. Choose a configured provider or an installed Ollama model. Without a model you can fill in each stage manually.
3. Check the roles, model and number of remaining requests on the project card. **Run team** sends one request per remaining step to the selected model. Each request includes the brief, role instruction, language and most recent output, which may be an unreviewed draft. Cloud calls may incur charges.
4. Keep the tab open. **Pause after stage** lets the current request finish. Completed handoffs are stored in this browser and marked **Auto**. If a request fails, review progress, select a model and resume. No automatic retries. A provider may still charge for an interrupted request.
5. Edit the last draft and select **Approve and finish**. This saves the result locally. **Download report** includes the intermediate drafts. No posts, trades or external commands are executed.

## Team projects · manual review

1. Choose **Team**. Pick **Short video**, **Product feature** or **Launch**. Build a sequence of two to five roles by changing the menus, removing steps or adding another stage.
2. Enter one brief, e.g. “Introduce local AI in a 30-second short for first-time users.” Click **Create project**. The short video template starts with an analyst, passes the research to the video editor and ends with social copy.
3. Enter a result manually, or select a model and click **Run** on the project card. Review or edit the draft. Click **Approve** to advance. That action makes no model call. Start each stage separately, with the provider you choose.
4. Click **Reopen stage** to revise the last approved result. **Download report** saves the brief and approved stages as text, even before the project is complete.

Project drafts and history stay in the same browser and origin, including after reload. Use a single tab while editing. Keep a copy of important reports before clearing site data. Existing 0.2 tasks remain available at the same local URL. Each brief supports 4,000 characters and each approved result 12,000. The robots produce text, including scripts and shot lists. The app does not automatically upload or post anything.

## Single agent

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

Choose a provider and click Run on a task. Each call sends the brief, role instruction and language to the selected provider. Team calls include the most recent approved result. Jarvis mode passes intermediate drafts without approval. Check it before switching from a local to a cloud model. A new run replaces the previous draft on success. OpenAI and DeepSeek use chat completions, Qwen uses the international DashScope endpoint, Claude uses Messages. Pick compatible models. Provider fees may apply. The included tests use mocked replies for local and cloud models. Account access, regional availability and model support require live verification.

## Boundaries

- Single user on loopback only. No authentication. Never expose this server publicly. Keep .env private. Do not share API keys in issues.
- Tasks and drafts are stored unencrypted in this browser. Clearing site data removes them. Optional dictation may send audio to your browser's speech service.
- Animation is illustrative. Task text appears on the monitors. Roles share a text-only workflow. No live trades, commands, background execution, video generation or publishing.
- Three.js and OrbitControls are bundled under public/vendor with their MIT license. Jarvis AI Office is released under the [MIT License](LICENSE).

## Development

The UI lives in public/app.js and public/office3d.js. The server allowlists static paths and provider endpoints. Run node --test test.mjs before proposing changes. Include steps, browser version and expected behavior with any bug report. Remove personal data from screenshots.

### Optional Linux paper trader

On a fresh x86-64 systemd host with curl, xz, tar and flock, review and run
`sudo bash deploy/install.sh` once. It verifies a pinned Node download and runs
an isolated service with no inbound port or exchange credentials. The worker
operates independently of the browser. Each pair starts flat at $10,000 virtual
equity. The first snapshot sets a checkpoint without booking historical trades.
Each poll (about once a minute) processes only new completed 15-minute bars.
The original market feed must remain available. On a gap or stale feed,
inspect errors before continuing. Never discard the checkpoint to hide a gap.

Check `systemctl status jarvis-paper` and `sudo cat /var/lib/jarvis-paper/status.json`.
Each pair file in that directory retains up to 5,000 recent trades and open state.
Stop with `sudo systemctl disable --now jarvis-paper`. To test locally use
`node paper.mjs --once` then `node paper.mjs --status` with Node 24.
