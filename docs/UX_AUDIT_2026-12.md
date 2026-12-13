# mridak.com — UX audit and content-adaptive redesign (December 2026)

Based on the design brief in `Review.pdf`. Method: walkthrough as a first-time farmer at 375 px and 1280 px, plus measured
contrast, tap-target and page-length checks on 16 screens. No interviews or live analytics were used, so the priorities
are expert judgement; check them against GA4 (`home_mode_selected`) after release.

## 1. First-time visitor walkthrough (before)

| Question | Finding |
|---|---|
| 5-second test | The first screen showed an install strip, a greeting, then "create an account". The leaf check started two-thirds down. |
| Two-click rule | Passed on paper (33 buttons on Home) but every choice had equal weight. No question told the farmer where to start. |
| Scannability | Home was 5.3 phone screens and ~500 words. Crop cards for 3 crops were stacked, 2,000 px of it. A 4th crop was dropped. |
| Phone friction | The floating mic covered "गैलरी". Back left the app. A 14-line disclaimer sat above the weather answer. |
| Desktop | A 520 px phone column in the middle of a 1280 px window. |

## 2. Issues and fixes

**Critical**

| Current issue | Impact on the farmer | Fix (done) |
|---|---|---|
| Install strip and account prompt above the main task | Looks like an advert or a login wall; people leave | Both moved to the end of Home |
| No single starting point | Reads everything or nothing | One question, "आज क्या काम है?", with four jobs |
| Scan screen started on wheat for every farmer | A banana leaf could be checked as wheat | Farmer's crops come first; the main crop is selected |
| Fixed "प्रकाश 92% / फोकस 88%" readings | Trusts a number that measured nothing | Removed |
| Disclaimer pushed the answer off screen | Gives up before the spray advice | One line, opens to the full text (kept in full in the footer) |
| Mic button over content | Wrong taps | Inline voice bar on Home; elsewhere it steps aside while scrolling down; hidden on Scan |

**High impact**

| Current issue | Impact | Fix (done) |
|---|---|---|
| "फसल रोग एवं पोषण जांच" / "सटीक 3-चरणीय पोषण उपचार" | Formal, says what it is, not what you get | "पत्ती की फोटो लें, रोग और इलाज जानें" / "पहले घरेलू और जैविक उपाय, फिर दवा।" |
| "फोटो खींचें" | Of what? | "बीमार पत्ती की फोटो लें" |
| Three crop cards stacked | Long scroll | One crop at a time, chips to switch, all crops included |
| Twelve tall tiles | 600 px of icons | Compact two-column rows |
| Header had 5 controls, two of them bare symbols | Guessing | Header keeps alerts, listen, language. Text size and land unit moved to the footer with written labels |
| Cut-off titles ("सरकारी योजना, KCC व फ…") | Unsure where they are | Short titles: "सरकारी योजनाएं", "खाद व मौसम", "घरेलू नुस्खे" |
| Phone column on desktop | Wasted space | Left rail with the same five anchors, two-column Home, wider lists |

**Polish:** colour changes 380 ms, panels fade and rise 340 ms, both off under "reduce motion". Focus rings everywhere.
Muted text darkened to ≥ 4.5:1. Tap targets ≥ 44 px on the controls that were 32–39 px.

**Later:** real crop and market photographs; shorter Crop-fit screen (11 screens long); plain-language pass on inner screens.

## 3. The four modes

| | doctor — बीमार फसल | grow — खेती का काम | sell — फसल बेचें | money — पैसा, योजना |
|---|---|---|---|---|
| Idea | healthy leaf | *mridak* means soil | brinjal on a mandi scale | passbook ink |
| Primary | `#15803d` | `#8a4b1f` | `#7a2f66` | `#24509a` |
| Dark (header, hero) | `#14532d` | `#4a2610` | `#451a3a` | `#14305f` |
| Soft surface / border | `#ecfdf5` / `#bbf7d0` | `#fbf3ea` / `#ecd3ba` | `#fbf0f7` / `#e9c9df` | `#eef4fc` / `#c5d8f2` |
| Page background | `#f5f7f4` | `#f8f5f0` | `#f8f5f7` | `#f4f6f9` |
| White on primary / on dark | 5.0 / 9.1 | 6.8 / 13.3 | 8.7 / 14.4 | 7.8 / 13.0 |
| Layout | photo hero + swipe row | decision, then one crop | one large number, dense rows | passbook table + checklist |
| Card | tall, one problem, one button | fact list with open/close remedies | 64 px row: crop, market, price | amount on the left, scheme on the right |
| Tone | calm, "what to do first" | today's decision | numbers first, few words | deadline and next step |
| Picture | leaf in a camera frame | live weather | none: the price is the picture | crop under an umbrella |
| Screens it colours | Scan, result, history, e-Mitra, alerts | Calendar, varieties, soil, fertilizer, remedies, state guide | Mandi | Schemes, news |

Never changes: header, tab positions, bottom bar (left rail on desktop), type family, and meaning colours — green = safe,
amber = careful, red = danger. Type stays Noto Sans in every mode because it is the family that covers all the scripts;
modes change size and weight instead.

## 4. How it works

- `modes.css` — tokens per `:root[data-mode]`, registered with `@property` so colours blend; layouts per `:root[data-home]`.
- `home-modes.js` — `MODES` maps each mode to its screens, colour and renderer. `select(mode)` changes Home,
  `onView(view)` recolours other screens. The choice is kept on the phone (`mridak_home_mode_v1`) and applied before first paint.
- To add a mode: one token block in `modes.css`, one entry in `MODES`, one tab and one `.hm-panel` in `index.html`.
- `style.css`: 224 hard-coded brand greens now use tokens. Rules named good/safe/success keep a fixed green.
