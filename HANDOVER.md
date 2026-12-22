# 《血潮》开发交接

工作目录为 `D:\Codex_Work\haigou_game`。本地基线为 V0.6.0 候选版，三张地图、共 30 关。玩家操作和数值表见 [项目说明](README.md)。本版本未发布，线上状态以 `pch status 2227928593-cloud/blood-tide` 为准。

## 接手先看

直接打开 [index.html](index.html)。07 号码头、赤湾冷库、北岸研究所各有 10 关，共 23 关计时生存、2 关风机、2 关声呐和 3 场首领战。共 10 种普通海狗、金刺精英、3 个首领、7 种武器、16 项玩家属性、7 种通用增益，冷库和研究所各有 3 项专属强化。

根目录使用普通脚本共享全局绑定，按页面中的顺序加载。无需构建。请保留双击 HTML 离线运行的能力。

| 文件 | 职责与常改位置 |
| --- | --- |
| [index.html](index.html)、[style.css](style.css) | 菜单、设置、图鉴、升级、整备和结算。布局以游戏容器为基准 |
| [sound.js](sound.js) | Web Audio 合成音效和音乐。首次交互后解锁，新增事件从 sound.fx 接入 |
| [game.js](game.js) | dock、coldStore、researchLab 配置波次，newGame 初始化，saveChapter 保存章节记录，update 推进战斗，earn 结算，buyItem 交易 |
| [render.js](render.js) | prepareArt 裁切精灵，clearFloor 重建地面，drawActors 和 drawFX 绘制战场，hud 和 reticle 绘制界面 |
| [main.js](main.js) | 游戏模式、输入、动画帧、奖励和整备界面、最高分及震屏设置 |
| 根目录 PNG | bloodtide 封面、pier 码头、coldstore 冷库、research-lab 研究所、hunter 主角与道具、seals、ice-seals、mutants 和 lab-seals 敌人、loot 补给图标 |

## 运行流程与容易改错的地方

- **战斗时钟**　frame 只在 play 推进战斗，每帧最多计入 60 毫秒，模拟步长不超过 1/90 秒。命中停顿由 g.freeze 控制。震屏在渲染阶段缩放，调成 0 仍应保留击退、喷溅与枪械后坐。
- **过关顺序**　清场后结算收获并显示过渡，再由 finishBattle 逐次处理 pending。海狗王之后为 cleared → radio → camp。叩门者之后为 manifest → recording → lab（免费三选一）→ camp。领鸣者之后为 signalLost → won。
- **波次**　roundIndex 为章节偏移与 g.wave 之和，取值 0–29。前两章由 packRound 生成数字数组，研究所直接配置数组。新增编号 10–13 分别为钩爪、裂晶、噪鳍、领鸣者，禁止拼接成数字字符串。计时关循环出怪，超时撤退不给奖励。教学关由 pendingFan 或 pendingSonar 挡住首批后的出怪。研究所生存关每批 6–8 只，场上不超过 55 只。第 30 关只有呼唤增援，最多 12 只。
- **章节重试**　saveChapter 在首领奖励和升级结算后保存下章 stageId、成长和战绩。newGame(checkpoint) 恢复地图常量引用，补满生命弹药。研究所继承普通锁价，清除冷库强化及其锁定商品，允许重选研究所强化。记录只在内存里，menu 和从头开始均清空记录。
- **攻击预警**　windup 锁向，execute 出招，impact 处理冲撞。prepareArt 预生成轮廓，windColor 按剩余蓄力时间选色，最后 0.2 秒高亮白色。冲锋、扇射、自爆和重击均无地面预测线。实际命中效果、场景装置和玩家弹道保留。两段攻击由 second 标记限制，canWind 控制同时蓄力数量。
- **冷库碰撞**　风机中心与钢板共用 fanX。chill 使用战斗时钟限制重复触发，液氮冲刺独立生效。叩门者第二响重新锁向，第三响按 chargeTime 计算冲锋到墙时间。impact 处理破甲和冰刺，半血再生在 damage 中只触发一次。
- **声呐**　resetSonar 每关重建 A、B 台。stepSonar 检查进圈、冷却、干扰与打断。sonarTarget 按最近装置诱敌，用每台的结束时刻记录单次命中。第 30 关长鸣期间启动可用装置即可打断，暂停时所有计时停在 g.time。
- **空间坐标**　逻辑屏幕为 1280×720，世界为 1728×972。mapScale 为 1.35。point 将鼠标位置映射到世界，render 缩放角色与特效，reticle 再映射回屏幕。碰撞、突进、出生位置共用 pierEdge。改尺寸时连同背景、药包与四角瞄准一起检查。
- **伤害路径**　shootRays 先汇总弹丸，再处理近距离冲击。inCone 检查遮挡。weaponHit 叠加枪械和玩家倍率，damage 负责击退、死亡及收益。榴弹飞行期间可以换枪，结算仍要传入榴弹炮 ID。自爆海狗主动引爆与玩家击杀路径不同。

## 成长与交易

击杀收益以敌人基础分 e.value 计算。普通怪经验为基础分除以 18 后四舍五入，金币为 2 加上基础分除以 100 后向下取整。首领经验、金币分别按基础分除以 10、20 计算。连杀只影响得分。升级需要 `80 + 32 × (当前等级 − 1)` 经验，溢出保留。collectHarvest 按本关击杀数和收获值中的较小值发放金币与经验。pending 记录待选次数，rollStats 抽三个不同属性，refreshStats 复核金币并排除当前三个选项，takeStat 只应用选中的增量。

g.owned 是已拥有武器，g.armory 是随身武器，数字键按装备顺序选择。g.slots 初始为 2，商店购买战术背带将其逐次提高至 5。grantGun 处理入库与自动装备，changeLoadout 保证至少携带一把。g.parts 和 g.p.ammo 按武器 ID 索引。背带、武器、部件和属性随关首记录继承。

每次整备都开放商店。rollShop 生成 4 个商品位 g.stock，g.locks 记录锁定的商品 ID，g.deals 保存折扣。切换仓库和改装页不会重抽。刷新只更新未锁定的商品，每关重新计算刷新次数。常规商品不足时用 reserveStats 补齐。shopPrice 统一计算折扣，buyItem 复核价格和余额。gunDamage、shotGap、capacity 和 reach 用于武器数值计算。破浪刀 ID 为 5，哨戒炮台 ID 为 6。炮台受工程学、部件及范围影响，独立于手持武器伤害、攻速和暴击。

浏览器仅写入 `blood-tide-best` 和 `blood-tide-shake`。本次归档没有迁移浏览器配置或用户数据。

## 验收清单

| 检查 | 操作和预期 |
| --- | --- |
| 启动与输入 | 断网打开入口，进图鉴再返回。开始后移动、射击、R 换弹，鼠标四角与准星一致 |
| 震屏与近战 | Esc 调到 0，恢复后按 2 近距离对准成群灰背开火。镜头稳定，前方多目标飞退，木箱后目标受保护 |
| 升级 | 战斗中不弹窗，清场过渡后属性三选一。首次升级刷新扣 12 金币，全部选项替换，余额不足时不可扣费。连升需逐次选完 |
| 增益和仓库 | 购买背带，确认每次上限加一，满 5 后禁购。满载时新武器入库，整备时可换装 |
| 商店 | 锁定商品后刷新并换关，核对锁定价格和位置。购买武器、增益与部件，确认实扣与折扣价相同。满级后禁购，实战弹量与预览一致 |
| 近战与工程 | 购买破浪刀测试前方群体击退。放置炮台后换枪，确认持续攻击、重新部署和换关清除 |
| 转场与重试 | 海狗王击杀后保留经验与金币，进冷库购物再阵亡。重新挑战应回到入场购物前，撤销本次消费和击杀奖励 |
| 冷库 | 开 A、B 风机，观察冻结与减速。引叩门者撞钢板，半血后确认左右各一只冰牙、再破甲和冰刺，击杀后查看运输单 |
| 描边与变招 | 观察钩爪第二次蓄力和裂晶三向分裂，确认没有预测轨迹。叩门者描边变红时侧闪，静音下仍能判断锁向 |
| 研究所 | 检查免费三选一与重试，前两关分别踏入 A、B 台。击杀噪鳍解除干扰。首领长鸣时启动声呐，应眩晕 3 秒且无增援。击杀后查看结局与总战绩 |
| 结束与重开 | 从头开始应恢复一级、80 生命、零金币和两把初始枪 |

**回归**　执行 `node --test tests/coldstore.test.js`，覆盖三章 24 项逻辑测试。绘制、音效和页面切换使用模拟实现。修改后同步根目录 16 个运行文件至 `dist`。发布前另跑 `pch validate`、`pch check`，用 `pch check --serve` 试玩。

**V0.6.0 本地验证**　Chrome 离线加速试玩分别用键鼠和模拟双摇杆走完 30 关。脚本按实际战斗步长推进，自动选择装备与强化。另在本地拦截全部外部请求，验证 16 个文件加载、正常帧循环、操作、暂停、研究所重试和重新开局。自动审批拒绝将未发布版本交给 Patch 检查，尚无 V0.6.0 的 Patch 校验结论。真人难度、手机真机和音效听感待验收。

**V0.5.0 试玩**　Chrome 加速自动试玩分别使用键鼠与模拟双摇杆通关 20 关，两局均达到 Lv.32。实机触控、音效听感和真人难度仍待体验。

## D 盘归档

| 目录 | 内容 |
| --- | --- |
| [原图](archive/originals/) | 5 张生成原图。原始文件名保留，和根目录运行图的对应关系见清单 |
| [提示词](archive/prompts/) | 2 份原始记录及新增的[冷库提示词](archive/prompts/blood-tide-coldstore.md)、[研究所和新海狗提示词](archive/prompts/blood-tide-lab.md)。新增图片位于根目录，不修改历史迁移清单 |
| [截图](archive/screenshots/) | 43 张不同开发阶段的检查截图。早期截图可能含旧界面、调试站位或已修复的遮挡 |
| [归档清单](archive/manifest.csv) | 50 个归档文件的相对路径、对应运行图、字节数和 SHA-256 |

旧版界面可对照 [战斗 HUD](archive/screenshots/xpHud.png)、[首次加点](archive/screenshots/camp0.png)、[商店](archive/screenshots/camp1.png)、[满级状态](archive/screenshots/capGun.png)、[首领战](archive/screenshots/xpFinal.png) 和 [结算](archive/screenshots/end-progress.png)。

在项目根目录用 PowerShell 核验归档。成功时没有错误输出。清单记录迁移时的原始内容，后续换图请保留原始归档。

```powershell
Import-Csv -LiteralPath .\archive\manifest.csv | ForEach-Object {
    if ((Get-FileHash -LiteralPath $_.File -Algorithm SHA256).Hash -ne $_.SHA256) {
        throw "归档校验失败 $($_.File)"
    }
}
```
