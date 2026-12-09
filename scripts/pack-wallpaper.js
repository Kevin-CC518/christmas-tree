import { execSync } from 'child_process';
import { createWriteStream } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

console.log('📦 Packing Wallpaper Engine plugin...');

try {
  const archiver = await import('archiver');
} catch {
  console.log('⚠️  archiver not installed, using zip command...');
}

const distDir = path.join(rootDir, 'dist');
const weDir = path.join(rootDir, 'wallpaper-engine');
const outputDir = path.join(rootDir, 'release');
const zipPath = path.join(outputDir, 'christmas-tree-wallpaper.zip');

try {
  execSync(`node -e "const AdmZip = require('adm-zip'); if(!AdmZip) throw new Error();"`, { stdio: 'pipe' });
} catch {
  try {
    await import('archiver');
  } catch {
    console.log('📦 Installing archiver...');
    execSync('npm install archiver --save-dev', { stdio: 'inherit' });
  }
}

try {
  const fs = await import('fs');
  const admZipModule = await import('adm-zip').catch(() => null);
  if (admZipModule) {
    const AdmZip = admZipModule.default;
    const zip = new AdmZip();
    if (fs.existsSync(distDir)) zip.addLocalFolder(distDir, 'dist');
    if (fs.existsSync(weDir)) zip.addLocalFolder(weDir);
    fs.mkdirSync(outputDir, { recursive: true });
    zip.writeZip(zipPath);
    console.log(`✅ Wallpaper Engine plugin packed: ${zipPath}`);
  } else {
    console.log('📦 Using archiver...');
    const archiver = await import('archiver');
    const fs = await import('fs');
    fs.mkdirSync(outputDir, { recursive: true });
    const output = createWriteStream(zipPath);
    const archive = archiver.default('zip', { zlib: { level: 9 } });
    output.on('close', () => console.log(`✅ Packed: ${archive.pointer()} bytes`));
    archive.on('error', (err) => { throw err; });
    archive.pipe(output);
    if (fs.existsSync(distDir)) archive.directory(distDir, 'dist');
    if (fs.existsSync(weDir)) archive.directory(weDir);
    archive.finalize();
  }
} catch (err) {
  console.error('❌ Pack failed:', err);
  process.exit(1);
}