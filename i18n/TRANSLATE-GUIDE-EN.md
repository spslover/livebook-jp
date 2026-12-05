# 翻译规范与术语表（活页课本 · 英文版）

读者：学中文理科课本、想用英文对照着学的学生和老师；也服务不懂中文的访客。
用途：中文原文不动，英文译文只进 `src/i18n/data-en/`。内容范围与日文版完全一致（同一份键表 `i18n/keys/`）。

## 产出格式（硬性）

- 输出文件：`src/i18n/data-en/<批次名>.js`，内容形如：

  ```js
  // <批次名> 批次
  export default {
    "中文原文": "English translation",
    "有<b>标签</b>的句子": "A sentence with <b>tags</b>",
  };
  ```

- 键 = 键表里的中文原文（**一字不差**，包括空格、换行（写成 `\n`）、标点）；值 = 英文。
- **一条不多、一条不少**：键表 `i18n/keys/<批次>.json` 里 `files` 的每个字符串 + `frags` 的每一条，都恰好出现一次。
- 字符串一律双引号 + JSON 转义（`\n`、`\"`）；不要用模板字符串、不要尾逗号。
- 自查命令（在仓库根目录）：`node tools/i18n_check.mjs <批次名> en`，**缺=0 且 问题=0 才算完成**；报告列出缺失键与标签问题。

## 译文规则

1. **术语**：英语理科教材的通行说法优先（术语表见下）。有标准译名必须用；看不准时用最直白的说法，不要生造。
2. **数字·单位·公式**：阿拉伯数字、单位（m/s、cm、Ω、℃）、字母符号、公式**原样保留**。
3. **HTML 标签**：`<b>` `<i>` `<sub>` `<sup>` `<small>` `<br>` 等标签**原样保留**，标签数量与嵌套位置对应（校验工具会查）。
4. **标点**：全角标点全部换成半角——中文逗号 "，" → ", "；句号 "。" → "."；问号 "？" → "?"; 冒号 "：" → ": "; 弯引号 " " → straight quotes " 或不要；顿号 "、" → ", "；省略号 "……" → "…"; 破折号 "——" → " — "。译文中不要出现全角标点（书名号《》除外，见下）。
5. **书名与人教版**："人教版《物理 八年级上册》" → "PEP Physics, Grade 8 Volume 1"（PEP = People's Education Press；年级用 Grade 7/8/9，高中用 Required/Selective Compulsory：必修第一册 = "Required Module 1"，选择性必修第一册 = "Selective Compulsory Module 1"）。书名号《》不保留。
6. **课本引用**："课本第 25–26 页" → "textbook pp. 25–26"（单页 "textbook p. 25"）；"见课本…" → "see the textbook"; "图1.4-2" → "Fig. 1.4-2"；"第一章" → "Chapter 1"；"实验活动3" → "Experiment Activity 3"。
7. **语气**：面向学生的说明句用短句、祈使句（"Watch the bubbles." "Record the temperature."）；按钮、标签用名词短语或动词原形，越短越好。不硬凑完整句。
8. **碎片（frags）**：模板字符串被 `${}` 隔开的静态块，运行时会和数字等拼回一句话——保持**可拼接性**：前导碎片带尾空格、中段碎片两头留好空格、尾部碎片不带尾空格（例：`" · 第 "` → `" · p."`，`" 页 · "` → `" · "`）。数字插进中间读起来必须是通顺英文。
9. **不要添加解释**、不要意译成长句；原文短就短。看不懂上下文时，可以打开键表 `files` 里列出的源文件**只读**地看上下文，不要改动源文件。
10. 同一个中文词，全篇用同一个英文译名。
11. **核心概念**：**活页 = live page**（本站的书页互动插图，全站统一）；**盖章 = stamp**（做完一张活页得到的章）；**掀开结论 = lift the conclusion**（对照课本结论的交互）；**老师演示 = teacher demo**。

## 通用词表

| 中文 | 英文 |
|---|---|
| 课本 / 教材 | textbook |
| 课本第 N 页 | textbook p.N |
| 预测 | Predict |
| 实验 | Experiment |
| 结论 | Conclusion |
| 观察 | Observe / observation |
| 记录 | Record |
| 数据 | Data |
| 步骤 | Steps |
| 器材 | Apparatus / equipment |
| 装置 | Setup / apparatus |
| 演示 | Demo / demonstration |
| 现象 | What you see / phenomenon |
| 读数 | Read the scale / reading |
| 测量 | Measure / measurement |
| 误差 | Error (of measurement) |
| 平均值 / 平均 | Average / mean |
| 点击 / 点一下 | Click / tap |
| 拖动 | Drag |
| 释放 | Release |
| 重来 / 重做 | Redo |
| 清零 | Reset |
| 猜一猜 | Make a guess |
| 注意 | Note / caution |
| 如果 | If |
| 例如 | For example |
| 大约 / 约 | about / approx. |
| 示意 | Schematic |

## 物理

| 中文 | 英文 |
|---|---|
| 力 / 重力 / 摩擦力 / 弹力 | force / gravity / friction / elastic force |
| 惯性 | inertia |
| 二力平衡 | equilibrium of two forces |
| 合力 | resultant force |
| 压强 / 大气压 | pressure / atmospheric pressure |
| 浮力 | buoyancy / buoyant force |
| 杠杆 / 滑轮 | lever / pulley |
| 功 / 功率 | work / power |
| 动能 / 势能 / 机械能 | kinetic energy / potential energy / mechanical energy |
| 内能 / 比热容 / 热量 / 温度 | internal energy / specific heat capacity / heat / temperature |
| 沸腾 / 蒸发 / 液化 | boiling / evaporation / condensation (gas→liquid) |
| 熔化 / 凝固 | melting / solidification |
| 升华 / 凝华 | sublimation / deposition |
| 音调 / 响度 / 音色 | pitch / loudness / timbre |
| 超声波 | ultrasound |
| 反射 / 折射 | reflection / refraction |
| 焦距 | focal length |
| 凸透镜 / 凹透镜 | convex lens / concave lens |
| 实像 / 虚像 | real image / virtual image |
| 入射角 / 反射角 / 法线 | angle of incidence / angle of reflection / normal |
| 平面镜 | plane mirror |
| 电荷 / 电流 / 电压 / 电阻 | electric charge / current / voltage / resistance |
| 电路 | circuit |
| 串联 / 并联 | in series / in parallel |
| 短路 / 断路 | short circuit / open circuit |
| 电功率 / 电能 | electric power / electrical energy |
| 磁体 / 磁极 / 磁场 / 磁感线 | magnet / magnetic pole / magnetic field / magnetic field line |
| 电磁感应 / 感应电流 | electromagnetic induction / induced current |
| 洛伦兹力 | Lorentz force |
| 交变电流 / 频率 | alternating current (AC) / frequency |
| 振幅 / 波长 | amplitude / wavelength |
| 横波 / 纵波 | transverse wave / longitudinal wave |
| 干涉 / 衍射 / 偏振 | interference / diffraction / polarization |
| 折射率 / 全反射 / 临界角 | refractive index / total internal reflection / critical angle |
| 刻度尺 | ruler |
| 游标卡尺 / 螺旋测微器 | vernier caliper / micrometer screw gauge |
| 弹簧测力计 / 天平 | spring dynamometer / balance |
| 量筒 | graduated cylinder |
| 电流表 / 电压表 | ammeter / voltmeter |
| 灵敏电流计 | galvanometer |
| 多用电表 | multimeter |
| 停表 | stopwatch |
| 打点计时器 | ticker-tape timer |

## 化学

| 中文 | 英文 |
|---|---|
| 元素 / 原子 / 分子 / 离子 | element / atom / molecule / ion |
| 原子团 | radical (atomic group) |
| 化学式 / 化学方程式 | chemical formula / chemical equation |
| 相对原子质量 / 相对分子质量 | relative atomic mass / relative molecular mass |
| 化合价 | valence |
| 单质 / 化合物 / 氧化物 | simple substance / compound / oxide |
| 酸 / 碱 / 盐 | acid / base / salt |
| 溶液 / 溶剂 / 溶质 | solution / solvent / solute |
| 溶解度 / 饱和 / 结晶 | solubility / saturated / crystallization |
| 过滤 / 蒸馏 / 蒸发结晶 | filtration / distillation / evaporation |
| 燃烧 / 氧化 / 还原 | combustion / oxidation / reduction |
| 催化剂 | catalyst |
| 化合 / 分解 / 置换 / 复分解反应 | combination / decomposition / single-displacement / double-displacement reaction |
| 酸碱指示剂 / 中和反应 | acid-base indicator / neutralization reaction |
| 质量守恒定律 | law of conservation of mass |
| 试管 / 烧杯 / 锥形瓶 | test tube / beaker / conical (Erlenmeyer) flask |
| 酒精灯 / 玻璃棒 / 漏斗 | alcohol lamp / glass rod / funnel |
| 集气瓶 / 蒸发皿 | gas-collecting bottle / evaporating dish |
| 长颈漏斗 / 分液漏斗 | long-neck funnel / separating funnel |
| 药匙 / 试管夹 | medicine spoon / test-tube holder |
| 滴定管 / 滴管 | burette / dropper |
| 铁架台 | iron stand |
| 品红 | fuchsin |

## 数学

| 中文 | 英文 |
|---|---|
| 有理数 / 绝对值 | rational number / absolute value |
| 单项式 / 多项式 / 同类项 | monomial / polynomial / like terms |
| 因式分解 | factorization |
| 整式 / 分式 | integral expression / algebraic fraction |
| 方程 / 一元一次方程 | equation / linear equation in one variable |
| 二元一次方程组 | system of linear equations in two variables |
| 不等式 | inequality |
| 平方根 / 立方根 / 算术平方根 | square root / cube root / principal square root |
| 勾股定理 | Pythagorean theorem |
| 坐标 / 横轴 / 纵轴 / 原点 / 象限 | coordinate / x-axis / y-axis / origin / quadrant |
| 函数 / 正比例 / 反比例 | function / direct proportion / inverse proportion |
| 一次函数 / 二次函数 | linear function / quadratic function |
| 抛物线 / 对称轴 / 顶点 | parabola / axis of symmetry / vertex |
| 平移 / 展开图 / 三视图 | translation / net (of a solid) / three views |
| 圆周角 / 圆心角 / 弧 / 弦 | inscribed angle / central angle / arc / chord |
| 切线 / 内切 / 外接 | tangent line / inscribed / circumscribed |
| 正多边形 | regular polygon |
| 旋转 / 轴对称 / 中心对称 | rotation / axial symmetry / central symmetry |
| 全等 / 相似 | congruence / similarity |
| 概率 / 随机事件 / 频率 | probability / random event / frequency |
| 中位数 / 众数 / 平均数 / 方差 | median / mode / mean / variance |
| 加权平均数 | weighted average |
| 普查 / 抽样 | census / sampling |

## 地理

| 中文 | 英文 |
|---|---|
| 经线 / 纬线 / 经度 / 纬度 | meridian / parallel (line of latitude) / longitude / latitude |
| 赤道 / 回归线 / 极圈 | equator / tropic / polar circle |
| 海拔 / 等高线 | altitude / contour line |
| 山地 / 丘陵 / 高原 / 平原 / 盆地 | mountains / hills / plateau / plain / basin |
| 板块 / 地壳 / 地幔 | tectonic plate / crust / mantle |
| 褶皱 / 断层 | fold / fault |
| 喀斯特 / 风化 / 侵蚀 / 沉积 | karst / weathering / erosion / deposition |
| 三角洲 / 冲积扇 | delta / alluvial fan |
| 气候 / 气温 / 降水 | climate / air temperature / precipitation |
| 季风 / 气压带 / 风带 | monsoon / pressure belt / wind belt |
| 气旋 / 反气旋 | cyclone / anticyclone |
| 锋面 / 冷锋 / 暖锋 | front / cold front / warm front |
| 水循环 / 河流 / 径流 | water cycle / river / runoff |
| 洋流 / 暖流 / 寒流 | ocean current / warm current / cold current |
| 城市化 / 区位 | urbanization / location factors |
| 可持续发展 | sustainable development |
| 秦岭—淮河 | Qinling–Huaihe line |

---

*规范版本 1（2026-12-01）。改术语请同步改这份文件。*
