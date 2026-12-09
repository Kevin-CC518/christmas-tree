import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_URLS = [
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
  'https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/hand_landmarker.task',
  'https://cdn.jsdelivr.net/gh/google/mediapipe@master/mediapipe/modules/hand_landmark/hand_landmarker.task',
];
const OUTPUT_DIR = path.join(__dirname, '..', 'public', 'models');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'hand_landmarker.task');

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

if (fs.existsSync(OUTPUT_FILE)) {
  console.log('✓ Model file already exists at public/models/hand_landmarker.task');
  process.exit(0);
}

function tryDownload(urlIndex) {
  if (urlIndex >= MODEL_URLS.length) {
    console.error('✗ All download sources failed.');
    console.warn('⚠ Gesture control may not work without the model file.');
    console.warn('⚠ You can manually download and place it at: public/models/hand_landmarker.task');
    process.exit(1);
  }

  const url = MODEL_URLS[urlIndex];
  console.log(`Attempt ${urlIndex + 1}/${MODEL_URLS.length}: ${url}`);

  const file = fs.createWriteStream(OUTPUT_FILE);
  const req = https.get(url, (response) => {
    if (response.statusCode === 200) {
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log('✓ Model downloaded successfully!');
        console.log('✓ File size:', fs.statSync(OUTPUT_FILE).size, 'bytes');
      });
    } else {
      file.close();
      fs.unlink(OUTPUT_FILE, () => {});
      console.warn(`  Status ${response.statusCode}, trying next source...`);
      tryDownload(urlIndex + 1);
    }
  });
  req.on('error', (err) => {
    file.close();
    fs.unlink(OUTPUT_FILE, () => {});
    console.warn(`  Error: ${err.message}, trying next source...`);
    tryDownload(urlIndex + 1);
  });
  req.setTimeout(15000, () => {
    req.destroy();
    file.close();
    fs.unlink(OUTPUT_FILE, () => {});
    console.warn('  Timeout, trying next source...');
    tryDownload(urlIndex + 1);
  });
}

tryDownload(0);