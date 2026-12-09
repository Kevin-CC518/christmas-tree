import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import AdmZip from 'adm-zip';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const distDir = path.join(rootDir, 'dist');
const weDir = path.join(rootDir, 'wallpaper-engine');
const outputDir = path.join(rootDir, 'release');
const zipPath = path.join(outputDir, 'christmas-tree-wallpaper.zip');

console.log('📦 Packing Wallpaper Engine plugin...');

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('❌ dist/index.html 不存在，请先执行 npm run build');
  process.exit(1);
}

const projectJson = path.join(weDir, 'project.json');
if (!fs.existsSync(projectJson)) {
  console.error('❌ wallpaper-engine/project.json 不存在');
  process.exit(1);
}

const zip = new AdmZip();

// Wallpaper Engine 要求 project.json 与 index.html 位于插件根目录
zip.addLocalFolder(distDir);
zip.addLocalFile(projectJson);

const preview = path.join(weDir, 'preview.png');
if (fs.existsSync(preview)) {
  zip.addLocalFile(preview);
} else {
  console.warn('⚠️  未找到 wallpaper-engine/preview.png，Steam 创意工坊预览图将缺失');
}

fs.mkdirSync(outputDir, { recursive: true });
zip.writeZip(zipPath);

const entries = zip.getEntries().map((e) => e.entryName);
console.log(`✅ Wallpaper Engine plugin packed: ${zipPath}`);
console.log(`   共 ${entries.length} 个文件，入口 index.html，预览图 ${fs.existsSync(preview) ? 'preview.png' : '缺失'}`);
