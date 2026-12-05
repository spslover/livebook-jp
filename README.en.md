[Overview (JA/EN/ZH)](README.md) | [日本語](README.ja.md) | **English** | [简体中文](README.zh-CN.md)

# Livebook · Interactive 3D Textbooks (Multilingual Edition)

Bring textbooks to life — explore science, math, and geography with your own hands right on the page.

Textbooks lie open on a virtual desk where you can click or drag to turn pages. Whenever you reach a page with a glowing illustration, click it and the diagram rises out of the paper as an interactive 3D **"live page"** ready to test, tweak, and explore.

Built on top of **[Livebook (活页课本)](https://livebook.derekfuture.club)** (© 2026 derekfuture), this repository adds a complete **Chinese / Japanese / English multilingual layer**:

- **4-mode language switcher** in the top bar: **Chinese (`中`)**, **Chinese–Japanese bilingual (`双`, default)**, **Japanese (`日`)**, and **English (`英`)**.
- **100% translation coverage**: Both Japanese and English dictionary chains cover **28,732 / 28,732** keys (~407,000 Chinese characters across 43 batches) — including the desk, table of contents, textbook metadata, UI controls, and all 220 published live pages.
- **Ready out of the box, privacy-first**: Try the upstream Chinese edition online at <https://livebook.derekfuture.club> (works on desktop and landscape mobile). No copyrighted textbook page images are hosted in this repository or on the web; to view original pages alongside the interactive labs, import your own local PDF inside the browser — it never leaves your device.

## Multilingual Support

Use the segmented language toggle in the top bar to switch modes at any time (preferences persist in `localStorage` under `livebook.lang`):

| Button | Mode | Behavior |
|---|---|---|
| **中** | Chinese | Original Simplified Chinese textbook text and UI |
| **双** | Bilingual ZH/JA *(default)* | Japanese UI chrome with Chinese on top and Japanese directly below inside lesson panels |
| **日** | Japanese | Full Japanese UI and lessons using standard Japanese junior/senior high terminology |
| **英** | English | Full English UI and lessons tailored for international learners and educators (falls back to Chinese on any unmatched dynamic string) |

The i18n engine (`src/i18n/i18n.js`) registers two independent dictionary chains — Japanese (`src/i18n/data/`) and English (`src/i18n/data-en/`) — using a three-stage lookup: **exact match → idempotency guard → dynamic template-fragment replacement**.

- Japanese translation plan & glossary: [i18n/PHASES.md](i18n/PHASES.md) · [i18n/TRANSLATE-GUIDE.md](i18n/TRANSLATE-GUIDE.md)
- English translation plan & glossary: [i18n/PHASES-EN.md](i18n/PHASES-EN.md) · [i18n/TRANSLATE-GUIDE-EN.md](i18n/TRANSLATE-GUIDE-EN.md)

## What's Inside

Livebook covers **28 People's Education Press (PEP) textbooks** with **220 published live pages**:

- **Junior High Physics (3 volumes, 65 live pages)**: Grade 8 Vol. 1 & 2 and Grade 9 Full Vol., spanning 20 chapters plus the Grade 8 Vol. 1 preface — sound, light, heat, mechanics, electricity, and magnetism.
- **Senior High Physics (6 volumes, 36 live pages)**: Required Modules 1–3 and Selective Compulsory Modules 1–3, centered on core student labs and demonstrations: ticker timer, projectile motion, centripetal force, simple pendulum for gravity, vernier caliper and micrometer, multimeter, EMF and internal resistance, double-slit interference, oil-film method, electromagnetic induction, break-circuit self-induction, AC, and Lorentz force.
- **Junior High Chemistry (2 volumes, 37 live pages)**: Grade 9 Vol. 1 & 2, covering oxygen, carbon dioxide, combustion, metals, solutions, acids, bases, and salts. Seventeen include a zoom-in micro-world view of molecules, atoms, and ions, and every page features a **Teacher Demo**.
- **Senior High Chemistry (5 volumes, 38 live pages)**: Required Modules 1–2 and Selective Compulsory Modules 1–3, from sodium, chlorine, iron, sulfur, and nitrogen to galvanic cells, electrolysis, chemical equilibrium, neutralization titration, and organic reactions.
- **Mathematics (5 volumes, 12 live pages)**: Grade 7 Vol. 1–2, Grade 8 Vol. 1–2, and Grade 9 Vol. 1 — rational number multiplication, solid nets, inequalities, the Pythagorean theorem, linear and inverse proportional functions, parabola translations, and inscribed angles.
- **Geography (7 volumes, 32 live pages)**: Junior High Grade 7 Vol. 1, Grade 8 Vol. 1–2, plus Senior High Required Modules 1–2 and Selective Compulsory Modules 1–2 — Earth's movements, topography, karst landforms, faults and folds, weather fronts, pressure and wind belts, and urban/industrial location.

### Guided Inquiry & Desk Experience

- **Physics & Chemistry**: Follow a full 4-step inquiry cycle — **Predict → Experiment & read instruments yourself → Derive the pattern from your own data → Lift the textbook conclusion to compare** and earn a stamp (*Observe*, *Measure*, *Explore*, or *Reason*).
- **Geography & Mathematics**: Follow a 3-step flow — **Think → Explore → Compare with the textbook**.
- **The Desk & Geography World**: The home screen is a study desk stacked with textbooks by subject. Opening Geography launches **Geography World** (`/?subject=dili`): a 3D Earth lit by the sun's real-time position, ringed by all 7 geography volumes. Switch views between day/night, tectonic plates, and pressure belts, or click any pinned flag to jump straight to that book's live page. Flags for the **Himalayas** and **Changbai Mountain** swoop down into real satellite imagery and elevation data before slicing out a 3D terrain block directly onto the open book page.
- **Desktop, Mobile & Offline**: Built for desktop browsers and classroom projectors, and fully usable in landscape mode on phones. Click **"Download offline edition"** on the home screen to export a standalone single-file HTML bundle (with any imported PDFs included) for USB drives and offline classrooms.

## Supported Textbook Editions

All 28 books match official **People's Education Press (PEP)** editions: Junior High Physics and Chemistry use the **2024 edition** (revised for the 2022 curriculum standards); Junior High Mathematics and Geography are also revised for the 2022 standards; Senior High Physics, Chemistry, and Geography use the **2019 edition** (2017 standards). Matching the exact edition and page count ensures illustrations and page numbers align properly. Digital editions are available on China's [National Smart Education Platform](https://basic.smartedu.cn).

<details>
<summary>Full list of 28 supported PEP textbook editions, PDF page counts, and editors</summary>

| Textbook (PEP) | Edition | PDF Pages | Curriculum Standard | Chief Editors |
|---|---|---|---|---|
| Physics, Grade 8 Vol. 1 (`《物理 八年级上册》`) | 2024 | 170 | Compulsory Education Physics (2022) | Peng Qiancheng |
| Physics, Grade 8 Vol. 2 (`《物理 八年级下册》`) | 2024 | 131 | Compulsory Education Physics (2022) | Peng Qiancheng |
| Physics, Grade 9 Full Vol. (`《物理 九年级全一册》`) | 2024 | 218 | Compulsory Education Physics (2022) | Peng Qiancheng |
| Physics, Required Module 1 (`《物理 必修第一册》`) | 2019 | 134 | Senior High Physics (2017) | General: Peng Qiancheng, Huang Shubo; Vol.: Peng Qiancheng, Qin Jianyun |
| Physics, Required Module 2 (`《物理 必修第二册》`) | 2019 | 114 | Senior High Physics (2017) | General: Peng Qiancheng, Huang Shubo; Vol.: Zhang Ying, Liang Xu |
| Physics, Required Module 3 (`《物理 必修第三册》`) | 2019 | 143 | Senior High Physics (2017) | General: Peng Qiancheng, Huang Shubo; Vol.: Peng Qiancheng, Qin Jianyun |
| Physics, Selective Compulsory Module 1 (`《物理 选择性必修第一册》`) | 2019 | 130 | Senior High Physics (2017) | General: Peng Qiancheng, Huang Shubo; Vol.: Zhang Ying, Liang Xu |
| Physics, Selective Compulsory Module 2 (`《物理 选择性必修第二册》`) | 2019 | 122 | Senior High Physics (2017) | General: Peng Qiancheng, Huang Shubo; Vol.: Gu Yahui, Fang Guirong |
| Physics, Selective Compulsory Module 3 (`《物理 选择性必修第三册》`) | 2019 | 143 | Senior High Physics (2017) | General: Peng Qiancheng, Huang Shubo; Vol.: Sun Xin, Cao Baolong |
| Chemistry, Grade 9 Vol. 1 (`《化学 九年级上册》`) | 2024 | 199 | Compulsory Education Chemistry (2022) | Wang Jing, Zheng Changlong |
| Chemistry, Grade 9 Vol. 2 (`《化学 九年级下册》`) | 2024 | 127 | Compulsory Education Chemistry (2022) | Wang Jing, Zheng Changlong |
| Chemistry, Required Module 1 (`《化学 必修第一册》`) | 2019 | 139 | Senior High Chemistry (2017) | General: Wang Jing, Zheng Changlong; Vol.: Wang Jing, Bi Hualin |
| Chemistry, Required Module 2 (`《化学 必修第二册》`) | 2019 | 139 | Senior High Chemistry (2017) | General: Wang Jing, Zheng Changlong; Vol.: Wang Jing, Bi Hualin |
| Chemistry, Selective Compulsory 1 (`《化学 选择性必修1 化学反应原理》`) | 2019 | 139 | Senior High Chemistry (2017) | General: Wang Jing, Zheng Changlong; Vol.: Fan Louzhen, Wu Haijian |
| Chemistry, Selective Compulsory 2 (`《化学 选择性必修2 物质结构与性质》`) | 2019 | 115 | Senior High Chemistry (2017) | General: Wang Jing, Zheng Changlong; Vol.: Wu Guoqing, Li Jun |
| Chemistry, Selective Compulsory 3 (`《化学 选择性必修3 有机化学基础》`) | 2019 | 163 | Senior High Chemistry (2017) | General: Wang Jing, Zheng Changlong; Vol.: Du Baoshan |
| Mathematics, Grade 7 Vol. 1 (`《数学 七年级上册》`) | 2022-std rev. | 202 | Compulsory Education Math (2022) | Wang Changping (Exec.: Li Haidong; Vol.: Wang Guangming) |
| Mathematics, Grade 7 Vol. 2 (`《数学 七年级下册》`) | 2022-std rev. | 202 | Compulsory Education Math (2022) | Wang Changping (Exec.: Li Haidong; Vol.: Song Lili) |
| Mathematics, Grade 8 Vol. 1 (`《数学 八年级上册》`) | 2022-std rev. | 182 | Compulsory Education Math (2022) | Wang Changping (Exec.: Li Haidong; Vol.: Sun Yanzhou) |
| Mathematics, Grade 8 Vol. 2 (`《数学 八年级下册》`) | 2022-std rev. | 206 | Compulsory Education Math (2022) | Wang Changping (Exec.: Li Haidong; Vol.: Zhang Weiyi) |
| Mathematics, Grade 9 Vol. 1 (`《数学 九年级上册》`) | 2022-std rev. | 186 | Compulsory Education Math (2022) | Wang Changping (Exec.: Li Haidong; Vol.: Wang Rong) |
| Geography, Grade 7 Vol. 1 (`《地理 七年级上册》`) | 2022-std rev. | 129 | Compulsory Education Geography (2022) | Fan Jie, Gao Junchang (Vol.: Li Xiubin) |
| Geography, Grade 8 Vol. 1 (`《地理 八年级上册》`) | 2022-std rev. | 133 | Compulsory Education Geography (2022) | Fan Jie, Gao Junchang (Vol.: Fang Xiuqi) |
| Geography, Grade 8 Vol. 2 (`《地理 八年级下册》`) | 2022-std rev. | 118 | Compulsory Education Geography (2022) | Fan Jie, Gao Junchang (Vol.: Qin Yanfei) |
| Geography, Required Module 1 (`《地理 必修第一册》`) | 2019 | 134 | Senior High Geography (2017) | General: Fan Jie, Gao Junchang; Vol.: Li Xiubin, Ding Yaoqing |
| Geography, Required Module 2 (`《地理 必修第二册》`) | 2019 | 134 | Senior High Geography (2017) | General: Fan Jie, Gao Junchang; Vol.: Yuan Shuqi, Liu Jian |
| Geography, Selective Compulsory 1 (`《地理 选择性必修1 自然地理基础》`) | 2019 | 106 | Senior High Geography (2017) | General: Fan Jie, Gao Junchang; Vol.: Yuan Xiaoting, Ding Yaoqing |
| Geography, Selective Compulsory 2 (`《地理 选择性必修2 区域发展》`) | 2019 | 102 | Senior High Geography (2017) | General: Fan Jie, Gao Junchang; Vol.: Ge Yuejing, Qin Yanfei |

</details>

## Viewing Original Pages: Importing a Textbook PDF

Because textbook copyrights belong to the publisher, the app renders clean placeholder spreads by default while keeping every interactive live page fully functional. To view original textbook pages:

1. Open any book and click **"Import textbook"** in the top-right corner (or drag and drop a PDF directly onto the page).
2. Livebook checks the PDF's page count against the table above and warns you if it appears to be a different edition.
3. Imported PDFs are stored strictly in your local browser storage and are **never uploaded**. They persist across reloads and browser restarts on the same machine.

## Local Development & Build

Livebook is built with **Three.js, N8AO, PDF.js, and Vite 8**, targeting modern browsers with WebGL2 support.

### Quick Start (Works Without PDFs)

You do not need any textbook PDFs to run the project locally — placeholder spreads work out of the box:

```bash
npm install
npm run dev        # http://127.0.0.1:5188
```

### Optional: Rendering Local PDF Pages

The repository includes chapter outline files (`*.目录树.json`) without textbook PDFs. To render local page textures for development, place your PDFs under `pdf/` using the exact Chinese folder and file names expected by `tools/pdf_paths.py` (or set `LIVEBOOK_PDF_DIR` to another directory with the same layout):

```text
pdf/
├── 物理/人教版/  八年级上册.pdf  八年级下册.pdf  九年级全一册.pdf
│                 必修第一册.pdf  必修第二册.pdf  必修第三册.pdf
│                 选择性必修第一册.pdf  选择性必修第二册.pdf  选择性必修第三册.pdf
├── 化学/人教版/  九年级上册.pdf  九年级下册.pdf
│                 必修第一册.pdf  必修第二册.pdf  选择性必修1.pdf  选择性必修2.pdf  选择性必修3.pdf
├── 数学/人教版/  七年级上册.pdf  七年级下册.pdf  八年级上册.pdf  八年级下册.pdf  九年级上册.pdf
└── 地理/人教版/  七年级上册.pdf  八年级上册.pdf  八年级下册.pdf
                  必修第一册.pdf  必修第二册.pdf  选择性必修1.pdf  选择性必修2.pdf
```

Check detected files with `python3 tools/pdf_paths.py`, then render page textures:

```bash
pip3 install pymupdf
npm run pages      # Renders pages to public/books/<book>/{hi,lo}/
npm run dev
```

### i18n Workflow & Verification

After modifying source text or updating Japanese/English translation batches:

```bash
node tools/i18n_extract.mjs        # Extract translatable keys into i18n/keys/
node tools/i18n_aggregate.mjs      # Aggregate Japanese dictionaries → src/i18n/data/all.js
node tools/i18n_aggregate.mjs en   # Aggregate English dictionaries → src/i18n/data-en/all.js
node tools/i18n_check.mjs          # Verify 100% Japanese coverage & HTML tag integrity
node tools/i18n_check.mjs en       # Verify 100% English coverage & HTML tag integrity
npm run build                      # Production build → dist/
```

### Deployment & Offline Bundles

- **Web deployment**: `./tools/deploy.sh` publishes to Cloudflare Pages (strips textbook page images keeping only covers, and runs lesson tests before pushing). Use `--dry-run` to test everything up to the push step, or `--preview` to inspect the production build on a local port.
- **Offline single-file build**: `node tools/build_offline.mjs` generates subject bundles under `dist-offline/<physics|chemistry|math|geography>/活页课本.html` (excluding unpublished books). Downloadable assets for the website live at `public/offline-<subject>.html` and `.zip` (capped at 25 MiB per file). Set `LB_OFFLINE_BOOKS` (comma-separated book IDs) to customize which volumes are included.

### Routes, Deep Links & Shortcuts

- **Pretty routes**: e.g., `/physics/pep/grade-8-vol-2`, `/geography/pep/selective-compulsory-1` (`pep` = People's Education Press), and `/?subject=dili` for Geography World.
- **Query & hash deep links**:
  - `?book=<id>`: open a specific book (`wuli-8s`, `wuli-8x`, `wuli-9`, `wuli-hs1`–`hs3`, `wuli-hsx1`–`hsx3`; `huaxue-9s`, `huaxue-9x`, `huaxue-hs1`, `huaxue-hs2`, `huaxue-hsx1`–`hsx3`; `shuxue-7s`, `shuxue-7x`, `shuxue-8s`, `shuxue-8x`, `shuxue-9s`; `dili-7s`, `dili-8s`, `dili-8x`, `dili-bx1`, `dili-bx2`, `dili-xb1`, `dili-xb2`).
  - `#p=23`: jump to PDF page 23.
  - `#live=lever`: open a specific live page directly.
  - `&pages=placeholder`: force placeholder spreads locally to preview the unimported online experience.
- **Keyboard shortcuts**: `←` / `→` to turn pages, `T` for the table of contents, `Esc` to close a live page, and `Space` to pause/resume a teacher demo.

## Project Structure

```text
src/
├── i18n/                 Multilingual engine (i18n.js), UI dicts (ui-ja.js / ui-en.js), and batches (data/ / data-en/)
├── book/                 3D book mesh, page-turning physics, progressive textures, hotspots, local PDF import & storage
├── content/              Textbook edition metadata (editions.js) and page/bbox index (books.json)
├── home/                 Desk home screen, book stacks, progress tracking, and offline bundle exporter
├── world/                Geography World 3D globe, day/night/plates/pressure layers, and terrain loader (terrain.js)
├── live/                 Live-page pop-up stage, textbook ink-and-wash styling, and in-book globe catalog (World.js)
├── lessons/              One module per live page (<id>.js)
│   └── kit/              Shared apparatus & interactions (circuits, optics, glassware, micro-world, terrain, teacher demo)
└── ui/                   Guided inquiry panel (Predict / Experiment / Conclusion, lift-tab, stamps) and 3D labels
i18n/                     Extracted key manifests (keys/), manual tables (manual/), translation plans & glossaries
tools/                    PDF rendering (render_pages.py), illustration detection (find_bbox.py), content build (gen_content.py),
                          i18n scripts (i18n_*.mjs), offline builder (build_offline.mjs), geo tools (geo/), smoke & QA tests
server/                   Cloudflare Workers feedback endpoint (feedback-worker.js)
docs/reviews/             Subject review notes for physics and chemistry
PLAN*.md                  Live-page roadmaps and completion status per subject
DESIGN-*.md               Design guidelines for Physics, Chemistry, Math, and Senior High Geography
QUALITY.md                Quality checklist for accepting a live page
```

## Adding a New Live Page

1. Add a row (`id`, section, figure number, PDF page) to the corresponding `PLAN*.md`, run `python3 tools/find_bbox.py` to locate the figure (adjust in `tools/bbox-overrides.json` if needed), and run `python3 tools/gen_content.py` to update `src/content/books.json`.
2. Create `src/lessons/<id>.js` exporting:
   - `predict` (question, choices, answer), `need` (unlock condition), and `conclusion` (textbook statement, formula, explanation, page reference) — or for Geography/Math, `flow: 'explore'` with `ask`, `need`, and `conclusion`.
   - `create(ctx)` returning `{ group, size, view, mount(ui), update(dt), pointer }`. Draw with `ctx.ink` (`paint`, `inked`, `hull`, `arrow`, `polyline`) and reuse apparatus from `src/lessons/kit/` where possible.
3. Verify against [QUALITY.md](QUALITY.md) and the subject's `DESIGN-*.md` so students read measurements themselves and derive patterns from their own data.
4. Run `node tools/i18n_extract.mjs`, add Japanese and English translations under `src/i18n/data/` and `src/i18n/data-en/`, aggregate both chains, and confirm zero missing keys or tag errors via `node tools/i18n_check.mjs` and `node tools/i18n_check.mjs en`.

## License & Acknowledgments

- Multilingual extension of **[Livebook (活页课本)](https://livebook.derekfuture.club)** (© 2026 derekfuture).
- Licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (see [LICENSE](LICENSE)): free to use, adapt, and share for personal study and school teaching with attribution under the same license; **non-commercial use only** (contact the author for commercial licensing).
- Textbook content copyrights belong to **People's Education Press (人民教育出版社)**. No textbook PDFs or page images are included in this repository.
