# 中英双语化 · 十期计划

把活页课本里的中文资料（约 2.9 万条 / 41 万字，43 个批次）分十期补上英文，内容范围与日文版完全一致。
英文系统（英文链、切换器「英」、校验工具）已在第 0 期建成，每期只是往 `src/i18n/data-en/` 里加译文批次，聚合后即生效。
切换器：中 / 双（中日对照）/ 日 / **英**（纯英文，未翻译的部分回退中文）。

## 系统怎么用（每期通用）

```bash
node tools/i18n_extract.mjs      # 键表已生成在 i18n/keys/，源码没改就不用重跑
node tools/i18n_aggregate.mjs en # 新批次落地后：重新汇总 src/i18n/data-en/all.js
node tools/i18n_check.mjs <批次> en   # 覆盖率 + 标签完整性验收（缺=0、问题=0 为过）
node tools/i18n_check.mjs en     # 全量（不跟批次名）
npm run build                    # 构建验证
```

译员规范与术语表：`i18n/TRANSLATE-GUIDE-EN.md`。每期 = 派翻译代理跑该期批次，每个代理验收标准：`node tools/i18n_check.mjs <批次> en` 缺 0、问题 0。为避免并发超限，**每轮最多 2–3 个代理**，跑完再下一轮。英文不做日文版的 REUSE 批次借用——每批独立译全，共享碎片重复翻译无害。

## 十期安排

| 期 | 内容 | 批次 | 键数 | 状态 |
|---|---|---|---|---|
| 0 | **系统建成**（英文链 + 切换器「英」+ 工具参数化 + 规范）+ 界面小批 ui、data | ui、data | 29 | ✅ 完成 |
| **1** | **界面与目录**：书桌、目录、书名、全部活页标题、共享小组件、PDF 导入/离线包/反馈/地理世界全部界面 | misc、books-toc、kit-small | 4,129 | ✅ 完成（4129/4129） |
| **2** | **共享大组件 + 数学全科**：电路/微世界等组件；数学 5 册 12 张活页 | kit-mid、kit-big、book-shuxue-7s/7x/8s/8x/9s | 2,284 | ✅ 完成（2284/2284） |
| **3** | **初中物理 八上+八下** | book-wuli-8s、book-wuli-8x | 2,052 | ✅ 完成（2052/2052） |
| **4** | **初中物理 九年级全一册** | book-wuli-9-a、book-wuli-9-b | 1,720 | ✅ 完成（1720/1720） |
| **5** | **高中物理 必修一/二/三** | book-wuli-hs1、hs2、hs3 | 2,679 | ✅ 完成（2679/2679） |
| **6** | **高中物理 选择性必修一/二/三** | book-wuli-hsx1-a/-b、hsx2、hsx3 | 2,765 | ✅ 完成（2765/2765） |
| **7** | **初中化学 九年级上册（前半）** | book-huaxue-9s-a-a、9s-a-b、9s-b-a | 2,564 | ✅ 完成（2564/2564） |
| **8** | **初中化学 九年级上册（后半）+ 九年级下册** | book-huaxue-9s-b-b、9x-a、9x-b | 2,882 | ✅ 完成（2882/2882） |
| **9** | **高中化学 必修一 + 必修二** | book-huaxue-hs1-a/-b、hs2-a/-b | 3,867 | ✅ 完成（3867/3867） |
| **10** | **高中化学 选择性必修 + 地理 7 册（收官）** | book-huaxue-hsx1/-hsx2/-hsx3、book-dili-7s/8s/8x/bx1/bx2/xb1/xb2 | 4,073 | ✅ 完成（4073/4073），全部 10 期收官（28732/28732，100%） |

合计：43 批 / 28,732 键（与日文版同一份键表）。

## 每期完成后的效果

- 切到「英」：该期覆盖的册次整页英文（动态拼出来的提示句按碎片替换，拼不齐的部分保留中文——已知兜底行为）。
- 第 1 期做完：书架、目录、所有活页的名字和封面信息即英文；第 2–10 期按册解锁该册活页内容的英文。

## 代理任务模板（跑某一期时逐批套用）

```
仓库根目录：C:\Dev\GitHub\livebook-jp
任务：把中文→英文翻译键表翻完并写成 JS 字典文件。
1. 先完整阅读 i18n\TRANSLATE-GUIDE-EN.md（格式与术语规范，必须严格遵守）。
2. 键表：i18n\keys\<批次>.json —— files 里每个字符串 + frags 里每一条都是要翻译的键。
3. 输出：src\i18n\data-en\<批次>.js，export default { "<键>": "<译文>", ... }，键一字不差、一条不多、一条不少。
4. 看不懂上下文的条目可打开键表 files 里列出的源文件只读参考，不要改动源文件。
5. 写完运行 node tools/i18n_check.mjs <批次> en，把"缺"和"问题"都清到 0 才算完成。
```

---
*计划版本 1（2026-12-01）。做完一期就把上表状态改成 ✅ 并在本文件底部记一行完成日期与覆盖率。*

## 完成记录

- **2026-12-01 · 第 1 期完成**：12024/28732 键（42%）。界面与目录译完（4129 键，3 批次）：misc（1790：PDF 导入、离线包、反馈、地理世界、书桌全部界面文案，含 frags 拼接与文件名碎片按日文链先例处理）、books-toc（1506：书名 PEP Physics Grade/Required/Selective Compulsory Module、247 个图号键程序化 Fig./Experiment 规则、章节标题含 U+3000/EM 空格特殊键逐一保真）、kit-small（833：读数卡、拖拽提示、通用小组件碎片）。三批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 18 批，构建通过；Playwright 冒烟（`&pages=placeholder`）目录抽屉 "Contents"、章节 "Chapter 7 Force" 带页码、活页抽屉 "Live pages in this book"、条目英文（"A small iron ball acted on by a magnet" 等）、印章 "To do"，零报错。产物：`src/i18n/data-en/{misc,books-toc,kit-small}.js`。
- **2026-12-05 · 第 10 期完成（全部收官）**：28732/28732 键（**100%**）。本期 4073 键、10 批次。化学选必 hsx1（电解 CuCl₂、KSCN/NO₂/温度三种平衡移动、铁钉吸氧腐蚀、中和热测定、沉淀转化 AgCl→AgI→Ag₂S、盐桥锌铜电池、强酸强碱中和滴定含半滴终点、盐酸 vs 醋酸）；hsx2（VSEPR 粘土牙签分子模型：水·氨·甲烷·二氧化碳，孤对电子对与键角）；hsx3（乙醇消去反应 140/170 ℃ 两温度分支含溴·高锰酸钾双检验、乙醛银镜反应含银氨溶液配制全分支）；地理 7 册（七上等高线/经纬网/公转/降水量柱状图、八上地势三级阶梯/束水攻沙、八下二十四节气/水土流失、必修一大气受热/喀斯特/热力环流/潮汐/水循环、必修二工业区位/地租剖面、选必 1 气压带风带/洋流/气旋反气旋/厄尔尼诺/断层褶皱/锋面/季风/板块·ETOPO1/垂直地带性、选必 2 黄河调沙·小浪底）。术语：El Niño/La Niña、anticline/syncline、vertical zonation、quasi-stationary front、elevated (hanging) river、water and sediment regulation、silver-mirror reaction、ammoniacal silver nitrate solution、lone electron pair 等。十批次 `i18n_check … en` 均 0 缺 0 问题，全量 `i18n_check en` 28732/28732（100%），aggregate en 43 批，构建通过；Playwright 冒烟 6 案（titration "Neutralization titration of a strong acid with a strong base"、silvermirror "The silver-mirror reaction of acetaldehyde"、jieti "The terrain steps down from west to east in three grades"、plates "Plate movement and landforms"、karst "Karst landforms"、basin "Moving sediment and reducing silt in the Yellow River"）全英文、零报错。`i18n_check.mjs` 顺带修正：单个 `en` 参数 = 英文全量（原实现会把它当批次名查到 0 批）。**至此全部 10 期完成，220 张活页、29 书全部英文可用（中/双/日/英四模式）。** 注：第 10 期三个代理曾于 12-02 上午撞 5 小时配额被掐断一次，恢复（SendMessage 续跑，保留上下文）后全部补齐；期间仅 dili-7s 已先行落盘（674 键），无残留坏文件。
- **2026-12-02 · 第 9 期完成**：26736/28732 键（93%）。高中化学必修一/必修二译完（3867 键，4 批次）。hs1-a（氯气漂白图2-14、导电性试验图1-9、氯气中 H₂ 燃烧图2-12、水合铁生成图3-8、离子反应实验1-3、Na/K 与水图4-9）；hs1-b（配制一定物质的量浓度溶液含容量瓶检漏/俯视仰视/洗涤、过氧化钠与水、钠在空气中燃烧、加热 NaHCO₃/Na₂CO₃、钠与水、Mg/Al 第三周期递变）；hs2-a（球棍模型实验活动8、乙烯与溴、甲烷与氯气光照、浓硫酸与铜、硝酸与铜含浓稀对比、乙酸乙酯制备、乙醇催化氧化）；hs2-b（氨溶于水喷泉含未干燥/漏气/混空气对照、原电池、NO₂ 溶于水注射器全分支、反应速率四组对照、沉淀法除粗盐杂质离子、SO₂ 漂白）。术语沿用全站（fuchsin、Ethylene、galvanic cell、fountain experiment 等）。四批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 33 批，构建通过；Playwright 冒烟 naburn（"Sodium burning in air"）+ fountain（"The fountain experiment: ammonia dissolving in water"）+ esterprep（"Preparing ethyl acetate"），零报错。已知边界：源码嵌套三元里零星中文字面量不在键表（日文链同样存在），未动。产物：`src/i18n/data-en/book-huaxue-hs1-a.js、-b.js、hs2-a.js、hs2-b.js`。
- **2026-12-02 · 第 8 期完成**：22869/28732 键（80%）。初中化学九年级上册后半 + 九年级下册译完（2882 键，3 批次）。9s-b-b（甲烷燃烧、二氧化锰催化作用三连实验、氧气性质四瓶对比、排水法收集含气密性/验满/倒吸/管口朝向纠错、品红扩散冷热水对比）；9x-a（酸的化学性质含除铁锈、碱的化学性质含氢氧化钠吸收 CO₂ 对照、常见碱实验活动、粗盐提纯全流程含产率、溶解吸热放热、稀释浓硫酸含错误操作、酸碱指示剂、金属与酸反应含活动性、金属活动性顺序铝铜银）；9x-b（碳酸钠/碳酸氢钠与酸、中和反应含 pH 突变、pH 试纸含洗净擦干、铁钉生锈条件控制变量、配制 6% 氯化钠溶液含仰视俯视、饱和溶液与结晶、溶解度曲线含描点测温、碘/高锰酸钾溶解性四管）。三批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 29 批，构建通过；Playwright 冒烟 mno2（"The role of manganese dioxide"）+ neutral（"Neutralization reaction"）+ solcurve（"Solubility curve"），零报错。**术语统一**：品红定词 fuchsin（三化学批次 30 处 fuchsine 统一改 fuchsin，GUIDE-EN 已记录）。产物：`src/i18n/data-en/book-huaxue-9s-b-b.js、9x-a.js、9x-b.js`。
- **2026-12-02 · 第 7 期完成**：19987/28732 键（70%）。初中化学九年级上册前半译完（2564 键，3 批次）。a-a（空气中氧气含量红磷实验全分支纠错、分子运动氨分子扩散含 C 对照、蜡烛燃烧观察描述、生石灰与水放热、二氧化碳溶解性软瓶变瘪）；a-b（石蕊纸花三朵对照、倾倒二氧化碳阶梯蜡烛、实验室制取二氧化碳含气密性/验满/收集法、燃烧的条件铜片白磷红磷+水下通氧+木煤石加热、木炭还原氧化铜含炸裂/倒吸/弹簧夹）；b-a（蒸馏水制取含暴沸/弃去初馏、电解水含验纯爆炸/体积比质量比、氢气验纯与燃烧、拉瓦锡汞实验完整操作链、质量守恒三方案）。术语：red phosphorus、ammonia molecule、quicklime、litmus、air-tightness check、pinch clamp、back-siphoning、bumping、electrolysis of water、law of conservation of mass 等。三批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 26 批，构建通过；Playwright 冒烟 airoxygen（"Measuring the oxygen content of air"）+ lavoisier（"Lavoisier studying the composition of air"）+ co2pour（"Pouring carbon dioxide"），零报错。产物：`src/i18n/data-en/book-huaxue-9s-a-a.js、-a-b.js、-b-a.js`。
- **2026-12-02 · 第 6 期完成**：17423/28732 键（61%）。高中物理选择性必修一/二/三译完（2765 键，4 批次）。选必一 a（动量守恒落点双验证、共振演示、受迫振动频率、弹簧振子周期、双缝干涉测波长、四针测折射率、弹簧纵波、气垫动量守恒、单摆测重力加速度、光的偏振）；选必一 b（水波狭缝衍射、波的叠加、绳波、单缝衍射、两球相位、肥皂膜薄膜干涉、全反射、水波干涉/反射/折射）；选必二（交变电流方向、安培力方向、门窗防盗报警、感应电动势大小、LC 振荡、楞次定律、光控开关、洛伦兹力演示仪、光敏电阻、断电/通电自感、热敏电阻、变压器电压与匝数）；选必三（布朗运动、毛细现象、气体等温变化、油膜法测分子大小、肥皂膜与棉线表面张力）。四批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 23 批，构建通过；Playwright 冒烟 singleslit（"Watching single-slit diffraction of light"）+ lenzcoil（"Exploring what affects the direction of an induced current"）+ oilfilm（"Estimating the size of an oleic acid molecule by the oil-film method"），零报错。产物：`src/i18n/data-en/book-wuli-hsx1-a.js、-b.js、hsx2.js、hsx3.js`。
- **2026-12-01 · 第 5 期完成**：14703/28732 键（51%）。高中物理必修一/二/三译完（2679 键）。必修一（牛顿第三定律双力传感器、纸带自由落体、力的合成平行四边形、手拉纸带测速度、弹簧弹力、探究加速度与力质量、牛顿管、位移比测加速度、下蹲超重失重、最大静摩擦力、打点计时器测速度）；必修二（向心力、机械能守恒纸带、气垫斜面、平抛竖直/水平分运动、曲线运动方向、蜡块合运动）；必修三先行完成（1210 键：安培力、电池电动势内阻、游标卡尺、螺旋测微器、电容器充放电、串联电压比、水果电池、多用电表、感应电流条件、金属丝电阻率、静电感应、静电屏蔽、缠丝测径）。三批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 19 批，构建通过；Playwright 冒烟 actionreaction（"Action and reaction forces"）+ centripetal（"Explore the expression for the size of the centripetal force"），零报错。注：hs1+hs2 代理曾被配额掐断一次，恢复续跑后完成。产物：`src/i18n/data-en/book-wuli-hs1.js、hs2.js、hs3.js`。
- **2026-12-01 · 第 4 期完成**：7295/28732 键（25%）。初中物理九年级全一册译完（1720 键）。a 段（电流表、酒精测试仪、电功率、通路断路短路、做功改变内能、串并联电流、扩散、调光台灯、两种电荷、四冲程汽油机、欧姆定律应用、家庭电路、电磁感应）；b 段（焦耳定律、磁场方向、伏安法测电阻、电动机、电磁铁与继电器、电阻影响因素、滑动变阻器、串并联、通电螺线管、比较吸热、电压规律、电压表）。两批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 14 批，构建通过；Playwright 冒烟（`&pages=placeholder`）ohm 整页英文（"How current depends on voltage and resistance"、Predict/Experiment/Conclusion）+ joule（"The heating effect of current and Joule's law"），零报错。注：9-a 代理曾被 5 小时配额掐断一次，恢复（SendMessage 续跑）后约 3.5 分钟补完，无残留问题。产物：`src/i18n/data-en/book-wuli-9-a.js、book-wuli-9-b.js`。
- **2026-12-01 · 进行中快照**（20:45 前后）：第 5 期的 hs3 已先行完成（1210 键，0 缺 0 问题）；第 4 期的 9-b 也在限额前完成（892 键，0 缺 0 问题）。**代理配额撞 5 小时上限**（约 23:06:59 重置）：hs1+hs2、9-a 两个代理翻译途中被掐断（未写文件，无残留坏文件）；第 1 期 misc / books-toc / kit-small 三代理尚未落文件。已完成累计 6,467 键（22%）。重置后用 SendMessage 恢复被掐断的代理（保留上下文）继续补齐。
- **2026-12-01 · 第 0 期完成**：29/28732 键。英文系统上线：`i18n.js` 英文链（`registerDictEn`/`ten`，允许结构性空碎片如 `' 页'→''`）、切换器第 4 个按钮「英」（纯英文，缺译回退中文）、`ui-en.js` 界面骨架、工具参数化（`i18n_aggregate.mjs en`、`i18n_check.mjs <批次> en`）、规范 `TRANSLATE-GUIDE-EN.md`（活页=live page、盖章=stamp 等全站统一术语）。`i18n_check en` 0 缺 0 问题，`npm run build` 通过。
- **2026-12-01 · 第 2 期完成**（先于第 1 期落地）：2284/28732 键（8%）。kit-big（化学微世界）、kit-mid（共享组件 721 条）、数学 5 册全部活页（有理数乘法、展开图、不等式、最短路径、勾股定理、一次函数、反比例函数、圆周角、配方法、抛物线平移）译完。七批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 9 批，构建通过；Playwright 冒烟（shuxue-8x 勾股定理，`&pages=placeholder`）ja→en 全英文：标题 "The Pythagorean theorem"、步签 Think / Explore / Conclusion in the textbook、题干英文、零报错。顺带修复 `ui-en.js` 漏词条：裸 `对照课本原文`（栏目标题，不带箭头）→ "Conclusion in the textbook"。冒烟注意：本地书页图不全的册（如 shuxue-8x 只有 20 张）深链深页会卡加载器，冒烟一律带 `&pages=placeholder`。产物：`src/i18n/data-en/{kit-big,kit-mid,book-shuxue-7s,7x,8s,8x,9s}.js`。
- **2026-12-01 · 第 3 期完成**：5168/28732 键（18%）。初中物理八上/八下译完（2052 键）。八上 19 课（平均速度、天平、沸腾、凸透镜成像、密度、近视眼、透镜、熔化、小孔成像、平面镜、色散、反射、折射、刻度尺、音调响度、温度计、真空罩闹钟、重新沸腾）与八下 20 课（阿基米德原理、浮力、滑轮组效率、力的作用效果、滑动摩擦、重力、密度计、动能、杠杆、液体压强、牛顿第一定律、机械能转化、压强、滑轮、合力、弹簧测力计、杆秤、潜水艇、托里拆利、二力平衡）全部译完，含全部 QA 引导与模板碎片。两批次 `i18n_check … en` 均 0 缺 0 问题，aggregate en 11 批，构建通过；Playwright 冒烟（`&pages=placeholder`）archimedes 整页英文（标题 "How the buoyant force compares with the weight of the displaced liquid"、Predict/Experiment/Conclusion、栏目 Think/Try it/Data/Conclusion from the textbook）+ boiling 标题英文，零报错。产物：`src/i18n/data-en/book-wuli-8s.js、book-wuli-8x.js`。
