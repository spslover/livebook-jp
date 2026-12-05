# 活頁教科書 · Livebook（多言語版 / Multilingual Edition / 多语版）

[日本語](#日本語)（[詳細版](README.ja.md)） | [English](#english) ([Full Guide](README.en.md)) | [简体中文](#简体中文)（[完整版](README.zh-CN.md)）

---

## 日本語

教科書が、ページの上で動き出す――机に広げた教科書から、自分の手で試して学べるインタラクティブ教材です。

オリジナルの **[活頁教科書（Livebook）](https://livebook.derekfuture.club)**（© 2026 derekfuture）をベースに、**中国語・日本語・英語の多言語環境**を実装しました。

### 主な特長

- **4つの言語モードを即時切り替え**：上部バーのスイッチから **中国語（中）**・**日中対照（双・既定）**・**日本語（日）**・**英語（英）** を選択可能（`localStorage` に保存）。
- **日英ともに翻訳率 100%**：日本語辞書（`src/i18n/data/`）と英語辞書（`src/i18n/data-en/`）の双方が **28,732 / 28,732 キー**（約40.7万字・43バッチ）を網羅し、UI・本棚・目次・公開中の全220本の活頁に対応しています。
- **全28冊・220本のインタラクティブ活頁**：人民教育出版社（人教版）の中学物理（3冊・65本）、高校物理（6冊・36本）、中学化学（2冊・37本）、高校化学（5冊・38本）、数学（5冊・12本）、地理（7冊・32本）を収録。
- **探究フローと地理ワールド**：物理・化学は「予想 → 実験（自分で目盛りを読む） → まとめを比較してスタンプ」、地理・数学は「考えてみよう → 見てみよう → 教科書と比べる」で学習できます。地理ワールド（`/?subject=dili`）ではリアルタイムの日照を反映した3D地球儀や、ヒマラヤ・長白山の実地形モデルを体験できます。
- **プライバシー配慮とオフライン対応**：リポジトリやサイトに教科書の紙面画像は含まれません。お手元の対応版 PDF をブラウザへ取り込むと原ページと並べて学習でき（PDF は端末内にのみ保存）、単一 HTML のオフライン版ビルドにも対応しています。

### クイックスタート

```bash
npm install
npm run dev        # プレースホルダページで即起動（http://127.0.0.1:5188）
```

多言語辞書の検証・本番ビルド：

```bash
node tools/i18n_check.mjs          # 日本語カバレッジ・タグ整合性チェック
node tools/i18n_check.mjs en       # 英語カバレッジ・タグ整合性チェック
npm run build                      # 本番ビルド（dist/）
```

> 対応する全28冊の版・PDFページ数・ローカル PDF レンダリング・ディレクトリ構成などの詳細は **[日本語版 README（詳細版）](README.ja.md)** をご覧ください。

### ライセンス・出典

- 上流プロジェクト：**[活頁教科書（Livebook）](https://livebook.derekfuture.club)**（© 2026 derekfuture）
- ライセンス：[CC BY-NC-SA 4.0](LICENSE)（個人学習・学校教育での利用・改変・再配布はクレジット表示と同一ライセンス継承を条件に無償。商用利用不可）
- 教科書内容の著作権は人民教育出版社に帰属します（PDF・紙面画像は同梱していません）。

---

## English

Bring textbooks to life — explore physics, chemistry, math, and geography with your own hands right on the page.

Built on top of **[Livebook (活页课本)](https://livebook.derekfuture.club)** (© 2026 derekfuture), this repository adds a complete **Chinese / Japanese / English multilingual layer**.

### Highlights

- **4-mode language switcher**: Toggle between **Chinese (`中`)**, **Chinese–Japanese bilingual (`双`, default)**, **Japanese (`日`)**, and **English (`英`)** from the top bar (persisted in `localStorage`).
- **100% Japanese & English coverage**: Independent Japanese (`src/i18n/data/`) and English (`src/i18n/data-en/`) dictionary chains cover all **28,732 / 28,732 keys** (~407,000 Chinese characters across 43 batches) across the UI, desk, catalog, and all 220 published live pages.
- **28 PEP textbooks, 220 live pages**: Junior High Physics (3 vols, 65), Senior High Physics (6 vols, 36), Junior High Chemistry (2 vols, 37), Senior High Chemistry (5 vols, 38), Mathematics (5 vols, 12), and Geography (7 vols, 32).
- **Guided inquiry & Geography World**: Physics & Chemistry walk through *Predict → Experiment & read instruments → Lift the conclusion & earn a stamp*; Geography & Math use *Think → Explore → Compare with the textbook*. **Geography World** (`/?subject=dili`) features a real-time sun-lit 3D globe and swoop-in satellite + elevation terrain blocks for the Himalayas and Changbai Mountain.
- **Privacy-first & offline-ready**: No copyrighted textbook page images are hosted or bundled. Import your own matching PEP PDF directly in the browser (stored locally only, never uploaded), or export a single-file offline HTML bundle.

### Quick Start

```bash
npm install
npm run dev        # Runs out of the box with placeholder pages at http://127.0.0.1:5188
```

Verify translations and build:

```bash
node tools/i18n_check.mjs          # Verify Japanese coverage & HTML tag integrity
node tools/i18n_check.mjs en       # Verify English coverage & HTML tag integrity
npm run build                      # Production build → dist/
```

> See **[English README (Full Guide)](README.en.md)** for the full 28-volume edition table, local PDF rendering, offline bundle build, deep links, and project structure.

### License & Attribution

- Upstream project: **[Livebook (活页课本)](https://livebook.derekfuture.club)** (© 2026 derekfuture)
- Licensed under [CC BY-NC-SA 4.0](LICENSE) (free for personal study and school teaching with attribution under the same license; non-commercial use only).
- Textbook copyrights belong to People's Education Press (人民教育出版社); no PDFs or page images are included in this repository.

---

## 简体中文

让课本活起来：在书页上，亲手探索课本里的知识。

本仓库在原版 **[活页课本（Livebook）](https://livebook.derekfuture.club)**（© 2026 derekfuture）的基础上，构建了完整的 **中 / 日 / 英多语体系**。

### 核心特性

- **顶栏四语一键切换**：支持 **中文（中）**、**中日对照（双，默认）**、**日文（日）**、**英文（英）** 四种模式（偏好保存在 `localStorage`），打通中国课本与日本或英语课堂的理科术语体系。
- **日英双语 100% 全量覆盖**：日文（`src/i18n/data/`）与英文（`src/i18n/data-en/`）两套独立词库均已完成 **28,732 / 28,732** 键（约 40.7 万字、43 个批次）全覆盖，涵盖书桌首页、章节目录、教材信息及全部 220 张上线活页。
- **28 册人教版教材、220 张活页**：涵盖初中物理（3 册 65 张）、高中物理（6 册 36 张）、初中化学（2 册 37 张）、高中化学（5 册 38 张）、数学（5 册 12 张）与地理（7 册 32 张）。
- **完整探究流程与地理世界**：物理/化学包含“预测 → 动手实验与亲自读数 → 对照课本结论并盖章”；地理/数学包含“想一想 → 动手看 → 对照课本原文”。进入 **地理世界**（`/?subject=dili`）可查看实时太阳光照 3D 地球，以及喜马拉雅、长白山的卫星影像与真实地形俯冲切片。
- **本地隐私导入与离线版**：仓库与站点不附带教材书页图片；支持在浏览器本地导入对应版本 PDF 对照原书页（文件不上传），亦支持打包单文件 HTML 离线版供无网教室使用。

### 快速启动

```bash
npm install
npm run dev        # 无需 PDF，直接以占位页启动于 http://127.0.0.1:5188
```

多语词库校验与生产构建：

```bash
node tools/i18n_check.mjs          # 校验日文覆盖率与 HTML 标签完整性
node tools/i18n_check.mjs en       # 校验英文覆盖率与 HTML 标签完整性
npm run build                      # 生成生产构建（dist/）
```

> 完整的 28 册教材版本与页数对照表、本地 PDF 渲染、离线打包、深链接参数与目录结构请查看 **[简体中文完整版 README](README.zh-CN.md)**。

### 版权与致谢

- 上游项目：**[活页课本（Livebook）](https://livebook.derekfuture.club)**（© 2026 derekfuture）
- 开源协议：[CC BY-NC-SA 4.0](LICENSE)（个人学习、学校教学可免费使用、修改、转发并需署名及相同协议共享；禁止商用）。
- 教材内容版权归人民教育出版社所有；仓库与站点均不附带教材 PDF 与课本书页图片。
