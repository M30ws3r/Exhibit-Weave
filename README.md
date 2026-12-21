
# Exhibit Weave
박물관·미술관 전시품의 잔여 노출 예산 및 대체 전시 설계 AI 에이전트


https://github.com/user-attachments/assets/9ece3a1a-a58c-4299-beac-ecee2eb44575


# ExhibitWeave

*Recording the stories of art, weaving the stories to come.*

ExhibitWeave is an **Atlassian Forge app for Jira and Rovo** that helps museum teams plan exhibition changes. It checks each object's light exposure, identifies when it should come off display, and suggests a replacement that can tell the same part of the story.



## What happens if we extend the exhibition by two weeks?


https://github.com/user-attachments/assets/ebfc969e-a19a-431d-82a9-b3e18a7bea31


**Two objects need to rotate out. The silk panel can stay.** In the sample exhibition, a merchant ledger shows how traders recorded transactions. A ship manifest can take its place because it gives visitors another primary record of the same trade network.

### Try the sample without Jira

1. Open the [live demo](https://m30ws3r.github.io/Exhibit-Weave/exhibitweave/demo.html) in your browser, or download [demo.html](docs/exhibitweave/demo.html) and open it offline.
2. Choose **Open exhibition** to check the original run, or **Simulate a two-week extension**.
3. In **Exposure Planner**, select **+14** and compare the proposed swaps. Try **+7**, **+28** or any number of days, and add late openings.
4. Open **Exhibitions Worldwide** and **Ask ExhibitWeave** to see the other screens. Without Rovo, each prepared question opens the matching scenario in Exposure Planner.
5. Switch the language from the flag menu next to **Gallery**.

The demo is the same screen as the Jira app, and it runs ExhibitWeave's planning engine in your browser. It makes no network requests and no changes to Jira. Jira task creation and the Rovo agent work only in the installed app, and Exhibitions Worldwide shows a dated snapshot of United States results. The museum, collection and exhibition are fictional.

### The decision in numbers

*Ports & Ledgers: Trade Cities 1780–1930* opens on 12 January 2027 at the fictional Hanbit Museum of Material Culture in Seoul. The extension moves closing day from **12 February to 26 February**, with no late openings.

| Object | Original run (lx·h) | Extended run (lx·h) | Peak budget use if unchanged | Proposal for 13 February |
| :--- | ---: | ---: | ---: | :--- |
| Merchant guild ledger (1789) | 6,300 | 9,000 | 113% | Swap in *Ship manifest, bound* (1792) |
| *Harbour at Dusk* (1871) | 10,500 | 15,000 | 120% | Swap in *Customs House Pier* (1868) |
| Machine-woven silk panel (1925) | 11,550 | 16,500 | 88% | Keep on display |

The extension adds **12,150 lx·h** across the three objects if all stay on view. Each object has its own limit. Spare capacity on the silk panel cannot offset excess exposure on the watercolour.

**Why can a 15,000 lx·h run exceed a 15,000 lx·h limit?** The run columns cover this exhibition alone. Peak use also accounts for earlier displays and loans in the sample's rolling 365-day window. On 11 January, the watercolour has already used 2,975 lx·h of its budget.

## From a Rovo question to a Jira work plan

> What happens if we extend the exhibition by two weeks?

1. **Compare schedules.** In **Exposure Planner**, select **+14** days and leave **Late opening** at **none**. Compare the closing dates, projected exposure and risk labels.
2. **Review the substitution.** Open **Compare replacement** for the ledger. The planner explains how theme, period, narrative role, material family and remaining exposure budget contribute to the ranking.
3. **Check the evidence.** The manifest scores **66/100** for fit in this example. Both manuscripts document trade and record keeping. The score helps rank candidates. A conservator still needs to review condition reports, case dimensions and light limits.
4. **Request approval.** After reviewing the proposal, choose **Request approval & create Jira tasks** and confirm to initiate approval, removal and installation work. The proposed swap date is the first day of the extension, before either object would exceed its budget.

<details>
<summary>View the Jira planner, object budgets and side-by-side replacement proposal</summary>

![Current and extended runs, three object budgets, and the ledger compared with the ship manifest](docs/exhibitweave/jira-exposure-planner.webp)

</details>

## Built for Rovo and Atlassian MCP


https://github.com/user-attachments/assets/db1b8da5-9e4c-480b-89ee-247d1cf71da2


| Module | What it does |
| :--- | :--- |
| **Rovo agent** `ExhibitWeave` | Answers planning questions with five actions: list exhibitions, forecast exposure, suggest substitutes, search exhibitions worldwide and create rotation tasks. |
| **Rovo MCP server** `ExhibitWeave MCP` | Exposes the four read-only tools to MCP clients. Task creation is not exposed through MCP. |
| **Rovo skill** `exhibitweave-planner` | Guides the agent step by step: find the exhibition, forecast exposure, then report each object's budget and plan. |
| **Jira global page** | Exposure Planner, Exhibitions Worldwide and Ask ExhibitWeave, built with Custom UI (React and TypeScript). |

Task creation runs as the signed-in user, so Jira applies that user's own permissions. The agent creates tasks only after the user agrees to the plan and names a Jira project. Rovo features need a site with Rovo enabled. On other sites the Jira page works fully, and the prepared questions open Exposure Planner instead.

## Exhibitions Worldwide


https://github.com/user-attachments/assets/91f47efd-61b4-4f4c-bee7-1db24b135583


Search **current and upcoming exhibitions** in three countries that publish open, live schedule data, then switch between **Gallery** and **Table**. Type the keyword in any of the 27 interface languages: a built-in glossary of art terms sends each source its own word, so *water lily*, *Seerosen* or *睡蓮* finds 수련 exhibitions in Korea and *nymphéas* in Paris, and Korean, Japanese, Chinese or Arabic searches reach Chicago and Paris in English and French. Words outside the glossary are translated on the device where the browser can (Chrome), and the Rovo agent translates the keyword itself. A word no source can read is left out, and the page says so instead of returning nothing.

| Country | Source | Key |
| :--- | :--- | :--- |
| United States | Art Institute of Chicago API | None |
| France | Paris Open Data — *Que faire à Paris ?* | None |
| South Korea | 한국문화정보원 한눈에보는문화정보 (data.go.kr 15138937, Open API) | data.go.kr service key |

Japan, Italy, Germany and China are not listed. ExhibitWeave found no open, live exhibition-schedule API for them that it could verify. For loan candidates, the Rovo agent can still search museum collections in Japan (Tokyo Museum Collection), Italy (Europeana) and Germany (Deutsche Digitale Bibliothek). Source details are in [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).

The screenshot below uses **preview data** to illustrate the layout. When an image is missing, ExhibitWeave can draw a typographic poster. These posters illustrate records and do not depict the original works.

<details>
<summary>View the featured exhibition and archive layout</summary>

![Worldwide preview with a generated exhibition poster, source label and a record with unknown dates](docs/exhibitweave/jira-worldwide.webp)

</details>

## Languages

The interface speaks **27 languages**: all 26 locales Atlassian Forge supports, plus Arabic with a right-to-left layout. Choose one from the round-flag menu beside the **Gallery** tab; it starts in English (US) and remembers your choice. Numbers follow the reader's format, and country and language names come from the browser's own locale data.

Live listings stay in the language their source publishes (English, French or Korean), and the page says so. You can translate them three ways:

- **Rovo (in Jira).** *Translate with Rovo* sends the listings to the ExhibitWeave agent in your language. The prepared questions on **Ask ExhibitWeave** are also sent in your language.
- **On this device.** In browsers with the built-in Translator API (Chrome desktop), the text is translated locally, for free, with no key.
- **Your own Gemini key (browser demo only).** The demo ships with no key. A visitor can paste their own; it stays in that tab, is sent only to Google's Gemini API and is never stored. The Jira app never loads this code.

Engine results keep their numbers and dates. Only the wording around them is translated. Object titles and live exhibition names are shown as published.

## Design: A Day in Light


https://github.com/user-attachments/assets/287b6c27-6d8a-4eb4-8798-68c315fc49d4


*Light changes. Memory remains.*

The gallery behind ExhibitWeave is painted, and the painting lives through one day in 84 seconds: dawn, morning, noon, afternoon, sunset, night, midnight and back to dawn. A WebGL shader renders it in real time. The statue, the architecture and the window stay fixed. Pigment, light, reflections and stars change.

![Seven times of day rendered from the same painting, from sepia dawn to starlit midnight](docs/exhibitweave/daylight-phases.webp)

- **Afternoon is the original painting.** The other phases grade the same image: sepia dawn, ivory morning, clear noon, vermilion sunset, indigo night and silver-blue midnight.
- **The sun moves behind the leaded window** at sunrise and sunset. The floor picks up its reflection.
- **Stars are fixed to the sky and the window.** They never appear over the statue, the text or the navigation. Each star twinkles slowly at its own rate, with no flashes.
- **One clock for the whole app.** Moving from the Gallery to the Exposure Planner continues the same time of day. Pause holds the exact frame, and resume carries on from it.
- **Work screens stay calm.** Banners run the same day at 45% strength. Tables, charts, forms and the Safe / Caution / Critical colours never change with the light.
- **Decoration only.** The simulated daylight never enters the exposure calculations.
- **Accessibility and performance.** With reduced motion, or without WebGL, you see the original afternoon painting. Rendering pauses when the tab or canvas is hidden, steps down on slow devices and releases the GPU context on unmount.

<details>
<summary>View the restrained banner in morning, sunset and midnight light</summary>

![The Exhibitions Worldwide banner at morning, sunset and midnight at 45% strength](docs/exhibitweave/banner-daylight.webp)

</details>

A compressed [28-second recording](docs/exhibitweave/a-day-in-light-28s.mp4) shows the full cycle. The cycle length is a single setting (`cycleDuration` in `custom-ui/src/art/daylight.ts`). A demo build can also set it with `VITE_EW_DAYLIGHT_CYCLE=28`.

## Scope and safeguards

- **Planning inputs** come from the exhibition schedule, recorded exposure history and object-specific light limits. ExhibitWeave does not measure light or control gallery fixtures.
- **Curatorial review** remains essential. Confirm the object's availability, physical fit and conservation requirements before moving it.
- **Access** to Rovo, Jira tasks and external lookups depends on the configured app and connected services. The browser demo runs the real planning engine but creates no Jira tasks and has no Rovo agent.
- **Security** is reviewed against the OWASP Top 10 in [SECURITY.md](SECURITY.md): input validation with zod, prepared SQL statements, AES-256-GCM envelope encryption for sensitive fields with keys held only in encrypted Forge variables, and error messages that expose no technical detail. See [PRIVACY.md](PRIVACY.md) for what the app stores.

## Install and develop

**Install on your Jira site.** Use the installation link on the Codegeist 2026 submission page. Rovo features also need Rovo on that site.

**Build from source.** You need Node.js 22 or later, the Forge CLI and an Atlassian developer account.

```bash
npm install && npm --prefix custom-ui install
npm run check                      # type check and 43 unit tests
npm --prefix custom-ui run build   # Custom UI for the Jira page
forge register                     # first time only, gives the app its own ID
forge variables set --encrypt EW_KEK_v1 <base64 key>               # field encryption key
forge variables set EW_KEK_CURRENT v1                             # active key ID (see SECURITY.md)
forge variables set --encrypt EW_DATA_GO_KR_SERVICE_KEY <key>      # South Korea schedules
forge variables set --encrypt EW_EUROPEANA_KEY <key>               # Italy collections
forge deploy && forge install
```

`npm --prefix custom-ui run demo` rebuilds the offline [demo.html](docs/exhibitweave/demo.html). Keep keys out of code, chat and commits.
