# ChatGPT-web

[![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/Niek/chatgpt-web/pages.yml?style=flat-square)](https://github.com/Niek/chatgpt-web/actions/workflows/pages.yml)
[![GitHub](https://img.shields.io/github/license/Niek/chatgpt-web)](/LICENSE)
[![All Contributors](https://img.shields.io/github/all-contributors/Niek/chatgpt-web?color=ee8449&style=flat-square)](#contributors)

## **URL**: <https://niek.github.io/chatgpt-web/>

![Screenshot of ChatGPT-web](.github/screenshot.png)

ChatGPT-web is a simple one-page web interface for OpenAI-compatible chat APIs. Select a provider, enter its API key, and the app discovers its available models. Your browser stores chats and your API key locally. It sends prompts directly to the selected provider.

## Features

- **Open source**: ChatGPT-web is open source ([GPL-3.0](/LICENSE)), so you can host it yourself and make changes as you want.
- **Local history**: Search chat titles and messages in the sidebar. Your history stays in your browser.
- **Chat preferences**: Open **API & Chat Settings** to switch to Ctrl+Enter (⌘+Enter on Mac) to send or generate a title after one to five prompts. Automatic titles are off by default. Each uses an extra provider request that may incur a charge.
- **Customizable**: You can customize the prompt, the temperature, and other model settings. Multiple models (including GPT-4) are supported.
- **Bring your own provider**: Use a supported API directly and pay only for that provider's usage.
- **Fast**: ChatGPT-web is a single-page web app, so it's [fast and responsive](https://pagespeed.web.dev/analysis/https-niek-github-io-chatgpt-web/8xv5uwrnes).
- **Mobile-friendly**: ChatGPT-web is mobile-friendly, so you can use it on your phone.
- **Voice input**: ChatGPT-web supports voice input, so you can talk to ChatGPT. It will also talk back to you.
- **Pre-selected prompts**: ChatGPT-web comes with a list of [pre-selected prompts](https://github.com/f/awesome-chatgpt-prompts), so you can get started quickly.
- **Export**: ChatGPT-web can export chats as a Markdown file, so you can share them with others.
- **Code**: ChatGPT-web recognizes and highlights code blocks and allows you to copy them with one click.
- **Desktop app**: ChatGPT-web can be bundled as a desktop app, so you can use it outside of the browser.
- **Image generation**: Generate images through OpenAI, xAI, Google Gemini, OpenRouter, or a compatible custom endpoint by prompting "show me an image of ...".
- **Streaming**: ChatGPT-web can stream the response from the API, so you can see the response as it's being generated.

## Supported providers

The setup screen has presets for:

- [OpenAI](https://platform.openai.com/docs/api-reference)
- [Anthropic](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk)
- [xAI](https://docs.x.ai/docs/api-reference)
- [Google Gemini](https://ai.google.dev/gemini-api/docs/openai)
- [Mistral AI](https://docs.mistral.ai/api)
- [APIpie](https://apipie.ai/)
- [OpenRouter](https://openrouter.ai/docs/quickstart)
- [MartLLM](https://martllm.com/)
- [Infron](https://infron.ai/docs/frameworks-and-integrations/openai-sdk)
- [OrcaRouter](https://docs.orcarouter.ai/)
- [Atlas Cloud](https://www.atlascloud.ai/docs)
- [Voight](https://docs.voight.xyz/gateway/quickstart)
- [BF16.ai](https://bf16.ai/docs)
- [Guts Verse](https://gutsverse.com/docs)
- [Wafer](https://docs.wafer.ai/serverless)
- [QuickSilver Pro](https://quicksilverpro.io/docs/)
- [AtmoRouter](https://atmorouter.dev/docs)
- Any custom OpenAI-compatible API

Anthropic's compatibility layer is intended primarily for testing and comparison. Some OpenAI request fields are ignored or translated; see [Anthropic's compatibility documentation](https://platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk) for the current limitations.

Image generation is available for providers with a compatible image endpoint. ChatGPT-web automatically uses the provider default, such as `gpt-image-2` for OpenAI, `grok-imagine-image-quality` for xAI, or `gemini-2.5-flash-image` for Google Gemini. The chat setting can override that default; providers without a known default require an explicit model ID.

## Run with Docker

From a checkout, run `docker compose up -d --build` and open <http://localhost:5173/>.
Only the web container starts by default. Run `docker compose down` to stop it.

Each successful Docker workflow on `main` publishes an AMD64 and ARM64 image to GHCR tagged with the full commit SHA. Only the current tip of `main` updates `latest`. To run the published image directly:

```bash
docker run --rm --read-only -p 127.0.0.1:5173:8080 ghcr.io/niek/chatgpt-web:latest
```

The container serves a production build on port 8080 as an unprivileged user. Compose binds to loopback. Adjust the published address if you need access from another machine.

### Provider defaults

Enter your API key in the browser. The contents of `config.json` are public. Keep keys out of this file and the image.

To preselect a provider, save a JSON file such as `provider.local` with `{"provider":"openrouter"}`. For a custom endpoint use the following format:

```json
{
  "provider": "custom",
  "apiBase": "https://example.com",
  "endpoints": {
    "models": "/models",
    "completions": "/chat/completions",
    "generations": "/images/generations",
    "embeddings": "/embeddings"
  }
}
```

Run `CHATGPT_CONFIG=./provider.local docker compose up -d --force-recreate`, or pass `-v "$PWD/provider.local:/public/config.json:ro"` to `docker run`. The app prefills the provider and API base only in browsers without a saved key. The endpoint must be reachable from the browser and allow cross-origin requests.

The `endpoints` object is optional. When migrating from the development container, move any `VITE_ENDPOINT_*` paths into the corresponding lowercase fields above. Each path starts with a single slash and is appended to `apiBase`. Omit any field to use its default path. Overrides apply only to the matching custom API base, including when you reopen saved chats.

## Development

Use Node.js 26 and npm. Run `npm ci` followed by `npm run dev`. Vite and Tauri development use port 5173, so stop any other server using that port first. Use `npm run dev:public` to expose Vite on your network.

- `npm test` runs the chat input and mock API regression tests.
- `npm run lint` and `npm run check` run Oxlint and Svelte/TypeScript checks. Warnings fail CI.
- `npm run format` formats files with Oxfmt. Use `npm run format:check` to check without writing.
- `npm run build` generates a static site. Deploy all of `dist/`, including the compressed tokenizer vocabulary in `assets/*.bin`.

For local Vite defaults, copy `.env.example` to `.env.local` and edit `VITE_PROVIDER` and `VITE_API_BASE`. The dev server also accepts a dummy `VITE_API_KEY` for the mock. Vite exposes these settings to the browser. Production builds ignore key defaults.

### Mock API

To try the app without contacting a provider, run both containers with the mock defaults:

```bash
docker compose --env-file .env.example --profile mock up -d --build --force-recreate
```

Alternatively run `npm run mock` alongside `npm run dev`. Select **Custom OpenAI-compatible** at <http://localhost:5173/>, use `http://localhost:5174` as the base URL and enter `mock` as the key. Use a fresh browser profile if you already have a saved provider.

- Send `d2 l10` for a two-second delay and ten sentences. The mock caps delays at 60 seconds and output at 100 sentences.
- Try `mock svg` or `mock html` with streaming enabled or disabled.
- Set the image model to `mock-image` and prompt “show me an image of ...” to return a test PNG.

Run `docker compose --profile mock down` to stop both containers.

### Updating pre-selected prompts

The _[prompts.chat](/src/awesome-chatgpt-prompts/)_ data provides the pre-selected prompts shown in the chat interface. The bundled list contains the 100 most-upvoted text prompts from the public prompts.chat API.

To refresh the bundled snapshot, run:

```bash
npm run update-prompts
```

The updater validates the response before atomically replacing `src/awesome-chatgpt-prompts/prompts.csv`, so an API or network failure leaves the existing snapshot intact.

## Desktop app

Install the [Tauri platform prerequisites](https://v2.tauri.app/start/prerequisites/), stable Rust and Node.js 26. Run `npm ci` in the repository root.

- `npm run tauri dev` starts Vite and the desktop app.
- `npm run tauri build` builds the frontend and produces native packages under `src-tauri/target/release/bundle/`.

## Contributors

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Michael-Tanzer"><img src="https://avatars.githubusercontent.com/u/23483071?v=4&size=100" width="100px" height="100px" alt="Michael Tanzer"/><br /><sub><b>Michael Tanzer</b></sub></a><br /><a href="#ideas-Michael-Tanzer" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=Michael-Tanzer" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/petergeneric"><img src="https://avatars.githubusercontent.com/u/870655?v=4&size=100" width="100px" height="100px" alt="Peter"/><br /><sub><b>Peter</b></sub></a><br /><a href="#ideas-petergeneric" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://danb.me"><img src="https://avatars.githubusercontent.com/u/8343178?v=4&size=100" width="100px" height="100px" alt="Dan Brown"/><br /><sub><b>Dan Brown</b></sub></a><br /><a href="#ideas-ssddanbrown" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=ssddanbrown" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/littlemoonstones"><img src="https://avatars.githubusercontent.com/u/32943414?v=4&size=100" width="100px" height="100px" alt="littlemoonstones"/><br /><sub><b>littlemoonstones</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=littlemoonstones" title="Code">💻</a> <a href="#ideas-littlemoonstones" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/maxrye1996"><img src="https://avatars.githubusercontent.com/u/28844671?v=4&size=100" width="100px" height="100px" alt="maxrye1996"/><br /><sub><b>maxrye1996</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/issues?q=author%3Amaxrye1996" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Mikemansour"><img src="https://avatars.githubusercontent.com/u/50986937?v=4&size=100" width="100px" height="100px" alt="Mikemansour"/><br /><sub><b>Mikemansour</b></sub></a><br /><a href="#ideas-Mikemansour" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/abc91199"><img src="https://avatars.githubusercontent.com/u/16594734?v=4&size=100" width="100px" height="100px" alt="abc91199"/><br /><sub><b>abc91199</b></sub></a><br /><a href="#ideas-abc91199" title="Ideas, Planning, & Feedback">🤔</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/fuegovic"><img src="https://avatars.githubusercontent.com/u/32828263?v=4&size=100" width="100px" height="100px" alt="fuegovic"/><br /><sub><b>fuegovic</b></sub></a><br /><a href="#ideas-fuegovic" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.liuin.cn"><img src="https://avatars.githubusercontent.com/u/20949383?v=4&size=100" width="100px" height="100px" alt="Sixzeroo"/><br /><sub><b>Sixzeroo</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=Sixzeroo" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://terryoy.github.io/"><img src="https://avatars.githubusercontent.com/u/1171589?v=4&size=100" width="100px" height="100px" alt="terryoy"/><br /><sub><b>terryoy</b></sub></a><br /><a href="#ideas-terryoy" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=terryoy" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://www.linkedin.com/in/yang-lyu-902/"><img src="https://avatars.githubusercontent.com/u/15838074?v=4&size=100" width="100px" height="100px" alt="Yang Lyu"/><br /><sub><b>Yang Lyu</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/issues?q=author%3Ayanglyu902" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ryanhex53"><img src="https://avatars.githubusercontent.com/u/360426?v=4&size=100" width="100px" height="100px" alt="ryanhex53"/><br /><sub><b>ryanhex53</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=ryanhex53" title="Code">💻</a> <a href="#design-ryanhex53" title="Design">🎨</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/shivan2418"><img src="https://avatars.githubusercontent.com/u/40603805?v=4&size=100" width="100px" height="100px" alt="Emil Elgaard"/><br /><sub><b>Emil Elgaard</b></sub></a><br /><a href="#ideas-shivan2418" title="Ideas, Planning, & Feedback">🤔</a> <a href="#design-shivan2418" title="Design">🎨</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=shivan2418" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/felixschwamm"><img src="https://avatars.githubusercontent.com/u/50438383?v=4&size=100" width="100px" height="100px" alt="felixschwamm"/><br /><sub><b>felixschwamm</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=felixschwamm" title="Code">💻</a> <a href="#ideas-felixschwamm" title="Ideas, Planning, & Feedback">🤔</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Webifi"><img src="https://avatars.githubusercontent.com/u/5082671?v=4&size=100" width="100px" height="100px" alt="Webifi"/><br /><sub><b>Webifi</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=Webifi" title="Code">💻</a> <a href="#ideas-Webifi" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Madrawn"><img src="https://avatars.githubusercontent.com/u/1095756?v=4&size=100" width="100px" height="100px" alt="Daniel Dengler"/><br /><sub><b>Daniel Dengler</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=Madrawn" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://ashkanph.github.io"><img src="https://avatars.githubusercontent.com/u/22937754?v=4&size=100" width="100px" height="100px" alt="Ashkan"/><br /><sub><b>Ashkan</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=Ashkanph" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/antopoid"><img src="https://avatars.githubusercontent.com/u/83502336?v=4&size=100" width="100px" height="100px" alt="antopoid"/><br /><sub><b>antopoid</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=antopoid" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/MitchBoss"><img src="https://avatars.githubusercontent.com/u/42152605?v=4&size=100" width="100px" height="100px" alt="MitchBoss"/><br /><sub><b>MitchBoss</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=MitchBoss" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/eltociear"><img src="https://avatars.githubusercontent.com/u/22633385?v=4&size=100" width="100px" height="100px" alt="Ikko Eltociear Ashimine"/><br /><sub><b>Ikko Eltociear Ashimine</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=eltociear" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/jaxtew"><img src="https://avatars.githubusercontent.com/u/6759159?v=4&size=100" width="100px" height="100px" alt="Jackson Stewart"/><br /><sub><b>Jackson Stewart</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/issues?q=author%3Ajaxtew" title="Bug reports">🐛</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/nielthiart"><img src="https://avatars.githubusercontent.com/u/154435?v=4&size=100" width="100px" height="100px" alt="Niel Thiart"/><br /><sub><b>Niel Thiart</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=nielthiart" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/MaksimMisin"><img src="https://avatars.githubusercontent.com/u/6176998?v=4&size=100" width="100px" height="100px" alt="Maksim Misin"/><br /><sub><b>Maksim Misin</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=MaksimMisin" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://r-wg.it/"><img src="https://avatars.githubusercontent.com/u/22281217?v=4&size=100" width="100px" height="100px" alt="romain.wg"/><br /><sub><b>romain.wg</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=romainwg" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://morgan.kr"><img src="https://avatars.githubusercontent.com/u/53516171?v=4&size=100" width="100px" height="100px" alt="Morgan"/><br /><sub><b>Morgan</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=morgan9e" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://codeberg.org/udon"><img src="https://avatars.githubusercontent.com/u/143291288?v=4&size=100" width="100px" height="100px" alt="Udon"/><br /><sub><b>Udon</b></sub></a><br /><a href="#design-UdonCodes" title="Design">🎨</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Ryan526"><img src="https://avatars.githubusercontent.com/u/11861916?v=4&size=100" width="100px" height="100px" alt="Ryan526"/><br /><sub><b>Ryan526</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=Ryan526" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Clemens123"><img src="https://avatars.githubusercontent.com/u/23274908?v=4&size=100" width="100px" height="100px" alt="Clemens123"/><br /><sub><b>Clemens123</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=Clemens123" title="Code">💻</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/karoc123"><img src="https://avatars.githubusercontent.com/u/11838556?v=4&size=100" width="100px" height="100px" alt="Tobias Zink"/><br /><sub><b>Tobias Zink</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=karoc123" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/al-global-tech"><img src="https://avatars.githubusercontent.com/u/155616440?v=4&size=100" width="100px" height="100px" alt="AL Global"/><br /><sub><b>AL Global</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=al-global-tech" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=al-global-tech" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/raullenchai"><img src="https://avatars.githubusercontent.com/u/989846?v=4&size=100" width="100px" height="100px" alt="Raullen Chai"/><br /><sub><b>Raullen Chai</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=raullenchai" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=raullenchai" title="Tests">⚠️</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=raullenchai" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/binyangzhu000-sudo"><img src="https://avatars.githubusercontent.com/u/224954946?v=4&size=100" width="100px" height="100px" alt="nb213"/><br /><sub><b>nb213</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=binyangzhu000-sudo" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=binyangzhu000-sudo" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://seenfinity.dev"><img src="https://avatars.githubusercontent.com/u/196230607?v=4&size=100" width="100px" height="100px" alt="Seenfinity"/><br /><sub><b>Seenfinity</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=Seenfinity" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=Seenfinity" title="Tests">⚠️</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=Seenfinity" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/FiendSaws"><img src="https://avatars.githubusercontent.com/u/341297962?v=4&size=100" width="100px" height="100px" alt="Fiend Saws"/><br /><sub><b>Fiend Saws</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=FiendSaws" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=FiendSaws" title="Tests">⚠️</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=FiendSaws" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/honqusafu-eng"><img src="https://avatars.githubusercontent.com/u/333353555?v=4&size=100" width="100px" height="100px" alt="honqusafu-eng"/><br /><sub><b>honqusafu-eng</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=honqusafu-eng" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=honqusafu-eng" title="Tests">⚠️</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="http://gutsverse.com"><img src="https://avatars.githubusercontent.com/u/205661157?v=4&size=100" width="100px" height="100px" alt="Muhammad Muqorrobin Al Anshori"/><br /><sub><b>Muhammad Muqorrobin Al Anshori</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=bynguts" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=bynguts" title="Tests">⚠️</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=bynguts" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/technoabsurdist"><img src="https://avatars.githubusercontent.com/u/92827957?v=4&size=100" width="100px" height="100px" alt="emilio andere"/><br /><sub><b>emilio andere</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=technoabsurdist" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=technoabsurdist" title="Tests">⚠️</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=technoabsurdist" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/meridah7"><img src="https://avatars.githubusercontent.com/u/149539994?v=4&size=100" width="100px" height="100px" alt="meridah7"/><br /><sub><b>meridah7</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=meridah7" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=meridah7" title="Tests">⚠️</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=meridah7" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://atmorouter.dev/"><img src="https://avatars.githubusercontent.com/u/182411926?v=4&size=100" width="100px" height="100px" alt="atmorouter.dev"/><br /><sub><b>atmorouter.dev</b></sub></a><br /><a href="https://github.com/Niek/chatgpt-web/commits?author=atmorouterdev" title="Code">💻</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=atmorouterdev" title="Tests">⚠️</a> <a href="https://github.com/Niek/chatgpt-web/commits?author=atmorouterdev" title="Documentation">📖</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->
