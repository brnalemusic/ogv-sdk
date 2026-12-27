#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;
const REPO = 'brnalemusic/ogv-sdk';
const DOCS_URL = 'https://chatvespera.vercel.app/ogv/docs';
const SITE_URL = 'https://brnalemusic.github.io/ogv-sdk/';

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

// `npm install -g github:...` leaves a dead link with npm 11, so every global install uses the release file.
function tarballUrl(version) {
  return `https://github.com/${REPO}/releases/download/v${version}/brnalemusic-ogv-sdk-${version}.tgz`;
}

function replaceVersionBlocks(content, version) {
  return content.replace(
    /https:\/\/github\.com\/brnalemusic\/ogv-sdk\/releases\/download\/v[^/\s]+\/brnalemusic-ogv-sdk-[^\s`]+\.tgz/g,
    tarballUrl(version)
  ).replace(
    /<!-- VERSION:START -->[\s\S]*?<!-- VERSION:END -->/g,
    `<!-- VERSION:START -->v${version}<!-- VERSION:END -->`
  );
}

async function main() {
  const versionRaw = (await fs.readFile(path.join(root, 'VERSION'), 'utf8')).trim();
  const version = versionRaw.replace(/^v/, '');
  if (!SEMVER_RE.test(version)) {
    console.error(`[sync-version] Versão inválida em VERSION: "${versionRaw}"`);
    process.exit(1);
  }
  const tag = `v${version}`;

  // 1. package.json
  const pkgPath = path.join(root, 'package.json');
  const pkg = JSON.parse(await fs.readFile(pkgPath, 'utf8'));
  pkg.version = version;
  await fs.writeFile(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');

  // 2. src/version.ts
  const versionTsPath = path.join(root, 'src', 'version.ts');
  const versionTs = `export const OGV_PACKAGE_VERSION = '${version}';
export const OGV_SDK_VERSION = '${version}';
export const OGV_CLI_VERSION = '${version}';
export const OGV_RUNTIME_COMPAT_VERSION = '0.1.0';
export const OGV_RELEASE_TAG = '${tag}';
export const OGV_REPO = '${REPO}';
export const OGV_DOCS_URL = '${DOCS_URL}';
export const OGV_SITE_URL = '${SITE_URL}';
`;
  await fs.writeFile(versionTsPath, versionTs, 'utf8');

  // 3. browser/ogv-sdk.js
  const browserSdkPath = path.join(root, 'browser', 'ogv-sdk.js');
  if (await exists(browserSdkPath)) {
    let sdkJs = await fs.readFile(browserSdkPath, 'utf8');
    sdkJs = sdkJs.replace(
      /OGV Public SDK Browser Helper \([^)]+\)/,
      `OGV Public SDK Browser Helper (${version})`
    );
    sdkJs = sdkJs.replace(
      /\/\* @ogv-version \*\/\s*var VERSION = '[^']*';/,
      `/* @ogv-version */ var VERSION = '${version}';`
    );
    await fs.writeFile(browserSdkPath, sdkJs, 'utf8');

    // 7. Copy browser/ogv-sdk.js -> site/downloads/ogv-sdk.js
    const siteDownloads = path.join(root, 'site', 'downloads');
    await fs.mkdir(siteDownloads, { recursive: true });
    await fs.copyFile(browserSdkPath, path.join(siteDownloads, 'ogv-sdk.js'));
  }

  // 4. site/version.json
  const siteVersionPath = path.join(root, 'site', 'version.json');
  await fs.mkdir(path.dirname(siteVersionPath), { recursive: true });
  await fs.writeFile(
    siteVersionPath,
    `${JSON.stringify(
      {
        version,
        tag,
        repo: REPO,
        install: `npm install -g ${tarballUrl(version)}`,
        installLatest: `npm install -g https://github.com/${REPO}/releases/latest/download/ogv-sdk.tgz`,
        githubPackages: '@brnalemusic/ogv-sdk',
        docsUrl: DOCS_URL,
        siteUrl: SITE_URL,
        releaseUrl: `https://github.com/${REPO}/releases/tag/${tag}`,
      },
      null,
      2
    )}\n`,
    'utf8'
  );

  // 5. site/index.html
  const siteIndexPath = path.join(root, 'site', 'index.html');
  if (await exists(siteIndexPath)) {
    const html = await fs.readFile(siteIndexPath, 'utf8');
    const updated = replaceVersionBlocks(html, version);
    if (updated !== html) await fs.writeFile(siteIndexPath, updated, 'utf8');
  }

  // 6. README.md
  const readmePath = path.join(root, 'README.md');
  if (await exists(readmePath)) {
    const md = await fs.readFile(readmePath, 'utf8');
    const updated = replaceVersionBlocks(md, version);
    if (updated !== md) await fs.writeFile(readmePath, updated, 'utf8');
  }

  // 7. Pinned install in the CI guide
  const ciPath = path.join(root, 'docs', 'publicar', 'ci-cd.md');
  const ci = await fs.readFile(ciPath, 'utf8');
  const ciUpdated = replaceVersionBlocks(ci, version);
  if (ciUpdated !== ci) await fs.writeFile(ciPath, ciUpdated, 'utf8');

  console.log(`[sync-version] Sincronizado para ${tag}`);
}

main().catch((err) => {
  console.error('[sync-version] Erro:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
