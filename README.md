# 🖼️ Live Memory Wallpaper

A controllable live desktop wallpaper built with React 19, Three.js, Electron, and Wallpaper Engine. It now includes thirteen switchable 3D scenes, local photo memories, festival automation, and an opt-in microphone spectrum experiment.

## Current Status (2026-12-10)

- **Code complete:** multi-scene Phase 0–6, including Christmas, heart, initials, family home, silhouette, growth tree, skyline, city photo facade, Spring Festival, Mid-Autumn Festival, birthday, galaxy, and audio spectrum scenes.
- **Skyline:** 39 Chinese cities with procedural low-poly landmarks; no external model downloads.
- **Photo scenes:** photos remain optional; silhouette samples at most 2 local images, while growth tree, city facade, and galaxy provide 12, 12, and 16 slots respectively.
- **Audio privacy:** microphone analysis is disabled by default, performs local FFT only, and never records or plays the input back.
- **Validated:** TypeScript, production build, Electron packaging, packaged smoke tests, festival scene activation, audio denial fallback, and Phase 6 runtime/photo-input tests.
- **Still pending:** manual visual/performance acceptance, real microphone and Wallpaper Engine device tests, long-running memory checks, new screenshots/Workshop assets, and a new Phase 6 release.
- **Not yet implemented:** the full photo mosaic/atlas, EXIF/year-based sorting, scene-specific advanced gestures, and scene-transition/build caches remain future enhancements.

## 📝 Original Prompt

Gemini 3 in Google AI Studio and Claude 4.5 Sonnet in Cursor:

```
角色设定： 你是一位精通 React 19、TypeScript 和 Three.js (R3F) 的 3D 创意开发专家。 任务目标： 构建一个名为“豪华互动圣诞树 (Grand Luxury Interactive Christmas Tree)”的高保真 3D Web 应用。视觉风格需呈现“特朗普式”的奢华感，主色调为深祖母绿和高光金色，并伴有电影级的辉光效果。 技术栈： React 19, TypeScript, React Three Fiber, Drei, Postprocessing, Tailwind CSS。
核心逻辑与架构： 状态机： 包含 CHAOS（混沌散落）和 FORMED（聚合成树）两种状态，并在两者间动态变形。 双坐标系统 (Dual-Position System)： 所有元素（针叶、装饰物）初始化时需分配两个坐标： ChaosPosition：球形空间内的随机坐标。 TargetPosition：构成树木圆锥形状的目标坐标。
TargetPosition：构成树木圆锥形状的目标坐标。 在 useFrame 中根据进度 在两者间进行插值 (Lerp)。具体实现细节： 针叶系统 (Foliage)： 使用 THREE.Points 和自定义 ShaderMaterial 渲染大量粒子。 装饰物 (Ornaments)： 使用 InstancedMesh 优化渲染。分为各种颜色的礼物盒（重）、各种颜色的彩球（轻）、各种点缀灯光（极轻），赋予不同的物理推力权重。使用 Lerp 实现丝滑的归位动画。 后期处理： 启用 Bloom 效果（阈值 0.8，强度 1.2），营造“金色光晕”。
场景配置： 摄像机位置 [0, 4, 20]，使用 Lobby HDRI 环境光。
在里面加上很多拍立得样式的照片的装饰。
使用摄像头图像检测手势，手势张开代表 unleash，闭上就变回圣诞树。通过手的移动可以调整视角。
```

## 🛠️ Installation

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd live-memory-wallpaper
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   
   > 📝 Note: Local dev mode uses localStorage for sharing (works in same browser only)
   > For full cloud sharing, see step 4

4. **Configure Cloudflare (Optional - for cloud sharing):**
   - Follow the detailed guide in `cloudflare-setup.md`
   - Copy `env.example` to `.env.local` and fill in your Cloudflare credentials
   - Use `npm run dev:vercel` to test with full Vercel environment

5. **Open your browser:**
   - Navigate to `http://localhost:3010`
   - Allow camera access for gesture control
   - Microphone access is optional and is requested only when Audio Spectrum is enabled
   - Click "上传照片" to upload your photos


## 🎯 Usage

### Scene Selection

Open **Settings → Scene** to switch between the thirteen registered scenes. Spring Festival and Mid-Autumn Festival are selected automatically by lunar date in `auto` mode; Christmas remains the fallback.

For **Audio Spectrum**, select the scene and then explicitly enable **Microphone Spectrum**. If permission is denied or the microphone is disabled, an idle waveform is shown without accessing device data.

### Desktop & Wallpaper Engine

```bash
npm run dev:electron     # Electron development mode
npm run build:electron   # NSIS installer + portable build
npm run build:wallpaper  # Wallpaper Engine package
npm run smoke            # Packaged-app smoke test
```

The scene, scene text, city, theme, gestures, camera, and microphone options are also exposed through Wallpaper Engine properties where supported.

### Photo Upload & Sharing

1. **Upload Photos:**
   - Click "上传照片" to select multiple images
   - Photos are optional: every scene has a particle form or warm placeholders when no photos are loaded
   - Photos appear as polaroids on the Christmas tree
   - Silhouette uses at most 2 images; growth tree, city facade, and galaxy display at most 12, 12, and 16 images respectively in upload order
   - Folder drag-and-drop accepts up to 50 images; no local photo is uploaded unless sharing is explicitly requested

2. **Generate Share Link:**
   - After uploading photos, click "生成分享链接"
   - Wait 2-3 seconds for the upload to complete
   - Copy the generated link and share with friends

3. **View Shared Photos:**
   - Friends can open the share link in any browser
   - Photos will automatically load on the Christmas tree
   - No login or app installation required
   - Links expire after 30 days

### Gesture Controls

1. **Position your hand** in front of the webcam (visible in top-right preview)
2. **Move your hand** to control the camera angle:
   - Left/Right: Horizontal rotation
   - Up/Down: Vertical tilt
3. **Open your hand** (spread all fingers): Unleash chaos mode
4. **Close your fist**: Restore tree to formed mode

### Mouse Controls

When no hand is detected, you can:
- **Click and drag** to rotate the view
- **Scroll** to zoom in/out
- **Right-click and drag** to pan (disabled by default)

## 🏗️ Tech Stack

### Frontend
- React 19 with TypeScript
- React Three Fiber (R3F) for 3D rendering
- Three.js for WebGL graphics
- @react-three/drei for helpers
- @react-three/postprocessing for visual effects
- MediaPipe for hand gesture detection
- Tailwind CSS for styling

### Backend (Photo Sharing)
- Vercel Serverless Functions
- Cloudflare R2 (S3-compatible object storage)
- Cloudflare KV (key-value storage)
- AWS SDK S3 Client for R2 integration

### Features
- Thirteen registered 3D scenes with CHAOS ↔ FORMED transitions
- Hand, mouse, keyboard, and trackpad controls
- Local photo frames, polaroids, drag-and-drop folders, and cloud sharing
- Local Canvas threshold/Sobel silhouette sampling with built-in fallback shapes
- Deterministic growth-tree, city-facade, and galaxy photo layouts with fixed slot limits
- Automatic Spring Festival, Mid-Autumn Festival, and Christmas scene selection
- 39-city procedural skyline with landmark and city selectors
- Opt-in local microphone spectrum visualization with privacy-safe fallback
- Electron tray/settings persistence and Wallpaper Engine properties
- Multi-display windows, frame-rate limits, idle/lock/visibility pause, and DPR scaling
- Instanced rendering, bloom/post-processing, CI packaging, and packaged smoke tests

## 🎅 Happy Holidays!

May your code be merry and bright! 🎄✨
