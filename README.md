
https://github.com/user-attachments/assets/bae53ce6-9ebe-455f-8d30-7d751ea4cf02
# Exhibit Weave
박물관·미술관 전시품의 잔여 노출 예산 및 대체 전시 설계 AI 에이전트


# ExhibitWeave

*Protect the collection without losing the story.*

ExhibitWeave is an **Atlassian Forge app for Jira and Rovo** that helps museum teams plan exhibition changes. It checks each object's light exposure, identifies when it should come off display, and suggests a replacement that can tell the same part of the story.

https://github.com/user-attachments/assets/d285c4d5-00ba-4baa-a0f0-7c98e81827ef

## What happens if we extend the exhibition by two weeks?

**Two objects need to rotate out. The silk panel can stay.** In the sample exhibition, a merchant ledger shows how traders recorded transactions. A ship manifest can take its place because it gives visitors another primary record of the same trade network.

### Try the sample without Jira

1. Open the [live demo](https://m30ws3r.github.io/Exhibit-Weave/exhibitweave/demo.html) in your browser, or download [demo.html](docs/exhibitweave/demo.html) and open it offline.
2. Choose **Open exhibition** to check the original run, or **Simulate a two-week extension**.
3. In **Exposure Planner**, select **+14** and compare the proposed swaps. Try **+7**, **+28** or any number of days, and add late openings.
4. Open **Exhibitions Worldwide** and **Ask ExhibitWeave** to see the other screens.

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

## Exhibitions Worldwide

Search by country and keyword, then switch between **Gallery** and **Table**. The source label distinguishes exhibition schedules from collection records. A historical result can appear in a fresh search, so check the dates and status before treating it as an upcoming show.

The screenshot below uses **preview data** to illustrate the layout. When an image is missing, ExhibitWeave can draw a typographic poster. These posters illustrate records and do not depict the original works.

<details>
<summary>View the featured exhibition and archive layout</summary>

![Worldwide preview with a generated exhibition poster, source label, historical results and a record with unknown dates](docs/exhibitweave/jira-worldwide.webp)

</details>

## Design: A Day in Light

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
- **Access** to Rovo, Jira tasks and external lookups depends on the configured app and connected services. The downloadable sample covers the planning comparison only.
