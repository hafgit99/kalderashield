import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

const outDir = path.resolve(projectRoot, 'dist-extension');
const outDirFirefox = path.resolve(projectRoot, 'dist-extension-firefox');
const srcDir = path.resolve(projectRoot, 'src-extension');
const isDebugBuild = process.argv.includes('--debug');

// EXT-B2: Native messaging host registration files (KalderaShield-host.bat,
// com.kalderashield.desktop.json) embed machine-specific absolute paths and are
// generated at registration time by scripts/register-host.js into
// native-host-local/ — they are intentionally NOT produced by this build.

// Ensure outDir exists
if (fs.existsSync(outDir)) {
  fs.rmSync(outDir, { recursive: true, force: true });
}
fs.mkdirSync(outDir, { recursive: true });

async function build() {
  console.log('Compiling extension TS files using esbuild (' + (isDebugBuild ? 'debug' : 'release') + ')...');
  await esbuild.build({
    entryPoints: [
      path.join(srcDir, 'background.ts'),
      path.join(srcDir, 'content.ts'),
      path.join(srcDir, 'popup.ts'),
      path.join(srcDir, 'webauthn-inject.ts'),
      path.join(srcDir, 'webauthn-relay.ts')
    ],
    bundle: true,
    outdir: outDir,
    platform: 'browser',
    target: ['chrome105', 'firefox100', 'safari15'],
    minify: !isDebugBuild,
    sourcemap: isDebugBuild,
    legalComments: 'none',
  });

  // Sync tokens.css from src/styles/tokens.css into the build output only.
  // The source tree (src-extension/) is left untouched to avoid drift.
  const sourceTokensPath = path.resolve('src/styles/tokens.css');
  if (fs.existsSync(sourceTokensPath)) {
    fs.copyFileSync(sourceTokensPath, path.join(outDir, 'tokens.css'));
  } else if (fs.existsSync(path.join(srcDir, 'tokens.css'))) {
    fs.copyFileSync(path.join(srcDir, 'tokens.css'), path.join(outDir, 'tokens.css'));
  }

  // Copy HTML, CSS, Manifest
  fs.copyFileSync(path.join(srcDir, 'popup.html'), path.join(outDir, 'popup.html'));
  fs.copyFileSync(path.join(srcDir, 'styles.css'), path.join(outDir, 'styles.css'));
  fs.copyFileSync(path.join(srcDir, 'manifest.json'), path.join(outDir, 'manifest.json'));

  // Extension versioning is decoupled from desktop package.json so desktop
  // releases that do not change src-extension/ can reuse the already signed
  // extension version (e.g. AMO-signed XPI) without re-entering review queues.
  const distManifestPath = path.join(outDir, 'manifest.json');
  const distManifest = JSON.parse(fs.readFileSync(distManifestPath, 'utf8'));
  if (typeof distManifest.version !== 'string' || !/^\d+\.\d+\.\d+(?:\.\d+)?$/.test(distManifest.version)) {
    throw new Error('src-extension/manifest.json must declare a valid numeric version.');
  }
  console.log(`Extension manifest version (decoupled from package.json): ${distManifest.version}`);

  // Copy icons folder to dist (source lives in src-extension/icons, tracked in git)
  const distIconsDir = path.join(outDir, 'icons');
  if (!fs.existsSync(distIconsDir)) {
    fs.mkdirSync(distIconsDir, { recursive: true });
  }

  const srcIconsDir = path.join(srcDir, 'icons');
  if (fs.existsSync(srcIconsDir)) {
    const files = fs.readdirSync(srcIconsDir);
    for (const file of files) {
      fs.copyFileSync(path.join(srcIconsDir, file), path.join(distIconsDir, file));
    }
  }

  console.log('Extension build completed successfully inside dist-extension/ !');

  // Generate Firefox-specific build
  if (fs.existsSync(outDirFirefox)) {
    fs.rmSync(outDirFirefox, { recursive: true, force: true });
  }
  fs.mkdirSync(outDirFirefox, { recursive: true });

  const copyFolderRecursive = (src, dest) => {
    fs.mkdirSync(dest, { recursive: true });
    fs.readdirSync(src).forEach(file => {
      const srcFile = path.join(src, file);
      const destFile = path.join(dest, file);
      if (fs.lstatSync(srcFile).isDirectory()) {
        copyFolderRecursive(srcFile, destFile);
      } else {
        fs.copyFileSync(srcFile, destFile);
      }
    });
  };
  copyFolderRecursive(outDir, outDirFirefox);

  const firefoxManifestPath = path.join(outDirFirefox, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(firefoxManifestPath, 'utf8'));
  
  if (manifest.background && manifest.background.service_worker) {
    const bgJs = manifest.background.service_worker;
    delete manifest.background.service_worker;
    manifest.background.scripts = [bgJs];
    delete manifest.background.type;
  }
  
  fs.writeFileSync(firefoxManifestPath, JSON.stringify(manifest, null, 2));

  console.log('Firefox-optimized extension build completed inside dist-extension-firefox/ !');

  // Generate Safari-specific WebExtension build
  const outDirSafari = path.resolve('dist-extension-safari');
  if (fs.existsSync(outDirSafari)) {
    fs.rmSync(outDirSafari, { recursive: true, force: true });
  }
  fs.mkdirSync(outDirSafari, { recursive: true });

  copyFolderRecursive(outDir, outDirSafari);

  const safariManifestPath = path.join(outDirSafari, 'manifest.json');
  const safariManifest = JSON.parse(fs.readFileSync(safariManifestPath, 'utf8'));

  // Safari MV3 manifest refinements (replace Firefox gecko settings with Safari)
  safariManifest.browser_specific_settings = {
    safari: {
      strict_min_version: '15.4',
    },
  };

  fs.writeFileSync(safariManifestPath, JSON.stringify(safariManifest, null, 2));

  console.log('Safari-optimized WebExtension build completed inside dist-extension-safari/ !');

  // Strip Firefox-only browser_specific_settings from the Chromium/Edge build
  // after Firefox and Safari outputs have been copied, so Chrome Web Store and
  // Microsoft Edge Add-ons receive a clean MV3 manifest without Gecko warnings.
  if (distManifest.browser_specific_settings) {
    delete distManifest.browser_specific_settings;
    fs.writeFileSync(distManifestPath, JSON.stringify(distManifest, null, 2));
  }
}

build().catch((err) => {
  console.error('Extension build failed:', err);
  process.exit(1);
});