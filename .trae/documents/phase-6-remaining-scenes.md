# Phase 6：补齐四个记忆场景

## Context

Phase 5 已完成，路线图中仍有 `silhouette`、`growth-tree`、`city-facade`、`galaxy` 四个场景未开发。用户已确认本轮一次补齐这四项，使注册场景从 9 个增至 13 个，同时保留现有 Phase 5 和音频实验改动。

本轮遵循已确认决策：照片可选、无照片时展示完整粒子形态或暖色占位、所有照片仅在本地处理。不新增依赖，不执行 commit、push、tag 或 Release。

## 实施范围与边界

- `silhouette`：内置双人粒子轮廓；最多两张照片经本地 Canvas 阈值分割和边缘采样后生成左右人物，加载或分割失败时逐侧回退内置轮廓。
- `growth-tree`：树干、分层树枝、根部和树冠粒子；12 个照片槽位按当前上传顺序由下向上排列，不伪造年份。
- `city-facade`：有厚度的单栋夜间建筑粒子与 12 个照片窗户，复用现有相机手势旋转查看立面。
- `galaxy`：螺旋星带、明亮核心与远景星尘；16 个照片槽位按上传顺序由内向外排列。
- 四个场景均使用现有 FORMED/CHAOS 聚散、摄像头/鼠标/键盘旋转与缩放，并提供独立粒子配色。
- 本轮不实现完整照片图集、EXIF/真实年份排序、场景专属高级手势、淡出过渡、三场景构建缓存；这些继续保留为后续增强。

## 实施步骤

### 1. 建立四个场景定义并注册

新增 `scenes/silhouette.ts`、`scenes/growthTree.ts`、`scenes/cityFacade.ts`、`scenes/galaxy.ts`，复用 `scenes/shared.ts` 的 `createChaosPositions`、`createRandomFactors`，同步生成可辨识的主粒子坐标和独立配色。

修改 `scenes/types.ts` 扩展 `SceneId`，修改 `scenes/registry.ts` 注册四项。设置面板和 `?scene=` 调试入口通过现有 `SCENE_LIST`、`resolveScene` 自动生效。

### 2. 以最小改动接入异步剪影采样

保留 `SceneDefinition.buildShape` 的同步契约，不把它改为异步。

- 新增 `scenes/silhouetteSampling.ts`：异步解码最多两张图片，绘制到约 192×256 的离屏 Canvas；根据边缘背景色差建立前景蒙版并计算 Sobel 边缘，分别采样轮廓与内部点。解码、跨域读取或有效前景异常时返回该侧回退结果。
- 新增 `components/SilhouetteParticles.tsx`：首屏同步使用内置双人轮廓；异步结果通过请求序号和 effect 取消标记防止快速换图、切换场景后的旧请求覆盖。
- 修改 `components/Foliage.tsx`：增加可选外部 `SceneShape` 入口，仍复用现有材质和聚散动画；形状变化时只替换 geometry，由 R3F 释放旧 GPU 资源。
- 修改 `components/Experience.tsx`：仅剪影使用包装组件，其余场景继续直接使用 `Foliage`。

### 3. 复用一个轻量照片布局层

新增 `scenes/photoLayouts.ts`，用确定性数据描述成长树、城市立面、银河的照片目标位置、混沌位置、旋转和尺寸，避免渲染时随机跳动。

新增 `components/MemoryPhotos.tsx`：统一处理三种布局、固定槽位、暖色占位、纹理失败回退和 FORMED/CHAOS 动画；分别只消费前 12、12、16 张照片，使用稳定槽位 key，并在 URL 变化或卸载时释放纹理引用。

复用 `components/Polaroids.tsx` 中现有纹理 LRU。导出获取/释放接口时，一并修正 pending 加载期间卸载可能残留引用计数的问题，保持现有拍立得视觉不变。本轮不改造 `FamilyHome`，避免无关重构。

### 4. 接入专属渲染和外部入口

在 `components/Experience.tsx` 中为成长树、城市立面和银河挂载 `MemoryPhotos`，并按需补充少量程序化树干、窗框、银河核心装饰；不把 `SkylineCity` 的整套楼群带入城市立面。

修改 `electron/main.cjs` 的托盘场景菜单和 `wallpaper-engine/project.json` 的场景 combo，四个值与 `SceneId` 完全一致。继续使用现有全局上传、拖拽、照片文件夹和 WE `photoUrls`，无需新增 IPC 或设置字段。

### 5. 更新既有文档

代码与实际验证完成后更新：

- `D:\AIProject\github\live-memory-wallpaper-demo-plan.md`：新增 Phase 6，场景数改为 13，从未开发清单删除四项，保留图集、EXIF、专属手势、过渡缓存和实机验收待办。
- `D:\AIProject\github\手控桌面动态壁纸.md`：同步 13 场景、Phase 6 范围调整与真实验证状态。
- `D:\AIProject\github\live-memory-wallpaper\README.md`：更新场景列表、照片可选与上限说明，删除四项“未实现”描述，但不提前宣称视觉、60fps、WE 或长期稳定性验收通过。

## 验证

1. 执行 `npx tsc --noEmit`、`npm run build`、`git diff --check`，确认类型、生产构建和差异格式通过。
2. 启动本地页面，逐一打开四个 `?scene=` 地址；检查 Canvas、构图、独立配色、暖色占位和控制台错误。
3. 覆盖无照片、少于槽位、达到及超过上限的照片输入；剪影额外覆盖 1 张、2 张、无效图片及快速换图/切换，确认回退和竞态保护有效。
4. 在每个场景切换 FORMED/CHAOS、旋转和缩放，并循环切换新旧场景，检查照片与粒子聚散、纹理释放及旧场景无残留。
5. 构建 Electron  unpacked 版本并运行 `npm run smoke`，回归设置持久化、圣诞树及音频默认关闭行为；检查托盘与 WE JSON 四个入口一致。
6. 真实摄像头手势、WE 内照片与授权、1080p 60fps、20 次切换显存趋势和长时间稳定性仍需实机验收，文档中不得提前标为完成。
