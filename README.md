# Sentinel-2 cloud screening for one field or site

SCL Scout finds the latest Sentinel-2 L2A scene that meets a local clear-pixel threshold. Use a WGS84 square or one GeoJSON Polygon. The [agent skill](skills/scl-scout/SKILL.md) and a dependency-free Node.js client show how to handle a match, a rejected pass and an empty search.

[Try a site without a key](https://scl-scout.9f2rz92f8p.workers.dev/?via=agent) · [API guide](https://scl-scout.9f2rz92f8p.workers.dev/docs?via=agent#agents) · [OpenAPI 3.1](https://scl-scout.9f2rz92f8p.workers.dev/openapi.json)

## Try Sentinel-2 satellite imagery screening over MCP

Connect a remote Model Context Protocol client to `https://scl-scout.9f2rz92f8p.workers.dev/mcp` using Streamable HTTP and no authentication. Leave key fields empty. [Setup and limits](https://scl-scout.9f2rz92f8p.workers.dev/docs?via=agent#mcp) · [Official registry entry](https://registry.modelcontextprotocol.io/v0.1/servers/dev.workers.9f2rz92f8p.scl-scout%2Fsentinel-2-satellite-imagery/versions/latest)

### Connect from VS Code

[Review SCL Scout in VS Code](https://vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522scl-scout%2522%252C%2522type%2522%253A%2522http%2522%252C%2522url%2522%253A%2522https%253A%252F%252Fscl-scout.9f2rz92f8p.workers.dev%252Fmcp%2522%257D). Check that the HTTP endpoint matches the URL above before you approve it. The server needs no API key or local executable. Skip this step if you already configured Scout.

Alternatively, run the following command once in a POSIX shell if the VS Code CLI is on your path. It adds the remote server to your user profile.

```sh
code --add-mcp '{"name":"scl-scout","type":"http","url":"https://scl-scout.9f2rz92f8p.workers.dev/mcp"}'
```

If installation links are disabled, use **MCP: Add Server** and enter the HTTP endpoint manually. Follow your organization’s access rules. [VS Code setup guide](https://code.visualstudio.com/docs/agent-customization/mcp-servers)

### Connect from Codex CLI

Run `codex mcp list` first. If you already have an entry named `scl-scout`, check its URL before making changes. Otherwise, add the remote server to your user configuration and inspect it.

```sh
codex mcp add scl-scout --url https://scl-scout.9f2rz92f8p.workers.dev/mcp
codex mcp get scl-scout
```

Start a new Codex session and use the saved-field prompt below. Scout needs no login. Leave bearer tokens and custom headers empty. A Codex session uses your usual model allowance. The saved example uses no Scout search quota. To remove this entry, run `codex mcp remove scl-scout`. [Codex MCP guide](https://developers.openai.com/codex/mcp/)

### Verify with a saved field

Start with this prompt in a connected agent.

> Call sentinel2_example once. Explain the saved field rejection using the acquisition date, qualifying cells, thin cirrus count and source. Do not run a live search.

Or run this Python example in a virtual environment with `python -m pip install "mcp==2.4.1"`. The script fetches a historical response without sharing a location or using a live search.

```python
import asyncio
from mcp import Client

async def main():
    async with Client("https://scl-scout.9f2rz92f8p.workers.dev/mcp") as client:
        result = await client.call_tool("sentinel2_example", {})
        if result.is_error:
            raise RuntimeError(result.content[0].text)
        data = result.structured_content
        scene = data["best_rejected"]
        print(data["outcome"], scene["acquired_utc"])
        print(scene["qualifying"], scene["total"], scene["thin_cirrus_cells"])
        print(scene["catalog"], data["attribution"])

asyncio.run(main())
```

Expect `below_threshold` on December 16, 2026 and counts of `143 174 31`. The 100% threshold excluded this observation. Keep the rejected scene separate from a match.

For a current search, call **one** of these tools with a non-sensitive site you have permission to share. Preserve the requested threshold.

| Tool | Example arguments |
| --- | --- |
| `sentinel2_point` | `{"lat":39.515,"lon":-119.805,"width_m":1000,"min_clear":90}` |
| `sentinel2_field` | The Polygon and minimum in [site.json](site.json) |

Live calls share the demo allowance. Limits include three MCP searches per IP per hour and 25 across the service per UTC day. Stop on a limit. The [REST API](https://scl-scout.9f2rz92f8p.workers.dev/docs?via=agent#limits) offers full masks and keyed searches. Keep API credentials out of MCP calls.

**Repeat a live example in the console.** Open the `api_console` link in the tool result. It carries no coordinates. The console starts with Sacramento, so select **California field · Polygon · 80%** for the unchanged [site.json](site.json) example or **Reno · 1 km square · 90%** for the point above. Create a free key if needed. Check the request, then run it once. This uses one API search. Compare the scene ID and cell counts if the same pass is still available.

**Repeat your own site without a script.** Open `api_console` and expand **Use my own API or MCP request**. Paste just the JSON arguments you sent to `sentinel2_field` or `sentinel2_point`. Leave out credentials, tool names and results. Select **Load request** and check the coordinates and minimum clear percentage. This step stays in your browser. Create a free key if needed, then choose **Run my site search** to send the site and use one API search. You can also reuse those arguments with the [local client](#run-a-current-search). Keep your key and recovery code out of chat.

## Why calculate cloud cover inside the boundary?

On December 25, 2026 the same Sentinel-2 image covered two 400 m squares in Washington, DC just 3.65 km apart.

| Square | Tile cloud cover | Qualifying pixels | Local clear | 90% minimum |
| --- | ---: | ---: | ---: | --- |
| RFK Stadium area | 59.08% | 385 / 400 | 96.25% | Pass |
| Kenilworth area | 59.08% | 0 / 400 | 0% | Skip |

A single tile rule would make the same decision for both squares. [Inspect the two grids and download the observations](https://scl-scout.9f2rz92f8p.workers.dev/sentinel-2-cloud-mask?via=agent#same-scene) or check the [original STAC record](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_18SUJ_20261225_0_L2A).

## Run two historical examples without signing up

Use Node.js 22 or later. Inspect [the client](scout-agent.mjs) before running it. Each command fetches a saved California response. Neither sends a key or consumes a search.

```sh
node scout-agent.mjs --sample
node scout-agent.mjs --miss
```

The same December 16 scene qualifies at 80% and falls short at 100%. It has 143 clear cells out of 174. The other 31 are thin cirrus. The second command keeps `latest` null and returns the observation under `best_rejected`.

## Use the agent skill

Read [SKILL.md](skills/scl-scout/SKILL.md) or copy its folder into your tool’s skills directory. With the [Skills CLI](https://github.com/vercel-labs/skills), list the available skill before installing it.

```sh
npx skills add A5omics/scl-scout --list
npx skills add A5omics/scl-scout --skill scl-scout
```

Try asking the agent to explain why the archived 100% field check failed. Ask for the acquisition time, local pixel counts and source URL. No live lookup is needed.

## Run a current search

Create a key in the [console](https://scl-scout.9f2rz92f8p.workers.dev/console?via=agent). Set `SCL_KEY` privately in your local environment. Keep credentials out of prompts, URLs and commits. Only use coordinates you can share with the service.

```sh
node scout-agent.mjs --live site.json
```

[site.json](site.json) is a small California polygon. Replace it with your own geometry or a point such as `{"lat":39.515,"lon":-119.805,"width_m":1000,"min_clear":90}`. One successful API response uses one search even if it is cached or nothing passes. The client makes one request and prints JSON including the remaining allowance. See [pricing](https://scl-scout.9f2rz92f8p.workers.dev/?via=agent#pricing), [usage limits](https://scl-scout.9f2rz92f8p.workers.dev/docs?via=agent#limits) and [data handling](https://scl-scout.9f2rz92f8p.workers.dev/terms?via=agent).

## Interpret a result

- **match** gives the UTC acquisition time, scene ID, percentages, pixel counts and catalog and classification URLs.
- **below_threshold** means no checked scene qualified. Use the best rejected scene to explain why.
- **no_coverage** means no candidate was checked. This alone says nothing about cloud cover.

The search considers up to five passes in 21 days. A truncated catalog, coverage gaps or imperfect classification can hide a usable pass. SCL classes 4, 5 and 6 count as clear. Clouds, shadows, cirrus, snow and missing data reduce the score. Retain the attribution supplied with the response.

Contains modified Copernicus Sentinel data (2026). Sentinel-2 L2A COGs via AWS Open Data and Element 84 Earth Search. For a local Python alternative, [reproduce four historical checks with Rasterio](https://github.com/A5omics/sentinel-2-field-cloud-mask).
