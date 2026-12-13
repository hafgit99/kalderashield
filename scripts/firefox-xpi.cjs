const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const firefoxDistDir = path.join(rootDir, 'dist-extension-firefox');
const stagingDir = path.join(rootDir, '.tmp', 'firefox-xpi');
const artifactsDir = path.join(rootDir, 'release-local', 'firefox');
const sourceManifestPath = path.join(rootDir, 'src-extension', 'manifest.json');
const EXPECTED_GECKO_ID = 'kalderashield@hafgit99.com';

function sanitizeNumericVersion(version) {
  if (typeof version !== 'string') {
    throw new Error(`Invalid extension version: ${String(version)}`);
  }
  const match = /^(\d+)\.(\d+)\.(\d+)(?:\.(\d+))?$/.exec(version);
  if (!match) {
    throw new Error(`Invalid numeric extension version: ${version}`);
  }
  const parts = [match[1], match[2], match[3], ...(match[4] !== undefined ? [match[4]] : [])]
    .map((part) => String(Number.parseInt(part, 10)));
  return parts.join('.');
}

function readExtensionVersion(manifestPath = sourceManifestPath) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  return sanitizeNumericVersion(manifest.version);
}

const args = new Set(process.argv.slice(2));
const shouldSign = args.has('--sign');
const skipBuild = args.has('--skip-build');
const channel = process.env.AMO_CHANNEL || 'unlisted';
const approvalTimeout = process.env.AMO_APPROVAL_TIMEOUT || process.env.WEB_EXT_APPROVAL_TIMEOUT;

const AMO_API_BASE = 'https://addons.mozilla.org/api/v5';

const excludedNames = new Set([
  'KalderaShield-host.bat',
  'com.kalderashield.desktop.json',
]);

function maskCommandArgs(cmdArgs) {
  const masked = [...cmdArgs];
  for (let i = 0; i < masked.length; i++) {
    if (masked[i] === '--api-secret' || masked[i] === '--api-key') {
      if (i + 1 < masked.length) {
        masked[i + 1] = '********';
      }
    }
  }
  return masked;
}

const npmCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
const npxCli = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npx-cli.js');

function resolveExecutable(command, commandArgs) {
  let executable = command;
  let args = commandArgs;

  if (command === 'npm') {
    if (fs.existsSync(npmCli)) {
      executable = process.execPath;
      args = [npmCli, ...commandArgs];
    } else {
      executable = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    }
  } else if (command === 'npx') {
    if (fs.existsSync(npxCli)) {
      executable = process.execPath;
      args = [npxCli, ...commandArgs];
    } else {
      executable = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    }
  } else if (command === 'node') {
    executable = process.execPath;
    args = commandArgs;
  }

  const shell = !fs.existsSync(npmCli) && process.platform === 'win32' && (command === 'npm' || command === 'npx');
  return { executable, args, shell };
}

function run(command, commandArgs, options = {}) {
  const { executable, args, shell } = resolveExecutable(command, commandArgs);

  console.log(`\n> ${command} ${maskCommandArgs(commandArgs).join(' ')}`);
  const result = spawnSync(executable, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell,
    ...options,
  });

  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

/**
 * Runs a command and captures its output instead of streaming it.
 *
 * The signing step needs to read web-ext's error: "already exists" is not a
 * failure to report, it is a state to recover from (see
 * fetchAlreadySignedXpi).
 */
function runCapture(command, commandArgs, options = {}) {
  const { executable, args, shell } = resolveExecutable(command, commandArgs);

  console.log(`\n> ${command} ${maskCommandArgs(commandArgs).join(' ')}`);
  const result = spawnSync(executable, args, {
    cwd: rootDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    shell,
    ...options,
  });

  const stdout = String(result.stdout || '');
  const stderr = String(result.stderr || '');
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);

  return { status: result.status, stdout, stderr };
}

function copyCleanExtension(src, dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });

  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (excludedNames.has(entry.name) || entry.name.endsWith('.map')) continue;

    const sourcePath = path.join(src, entry.name);
    const destinationPath = path.join(dest, entry.name);

    if (entry.isDirectory()) {
      copyCleanExtension(sourcePath, destinationPath);
    } else {
      fs.copyFileSync(sourcePath, destinationPath);
    }
  }
}

function readStagedManifest() {
  return JSON.parse(fs.readFileSync(path.join(stagingDir, 'manifest.json'), 'utf8'));
}

function assertFirefoxManifest(expectedVersion = readExtensionVersion()) {
  const manifest = readStagedManifest();
  const geckoId = manifest.browser_specific_settings?.gecko?.id;

  if (geckoId !== EXPECTED_GECKO_ID) {
    throw new Error(`Firefox manifest must include browser_specific_settings.gecko.id = ${EXPECTED_GECKO_ID}`);
  }

  // The packaged manifest must match src-extension/manifest.json.
  // Keeping staging clean ensures dist-extension-firefox wasn't left stale
  // from an earlier extension version.
  if (manifest.version !== expectedVersion) {
    throw new Error(
      'Firefox manifest version ' + manifest.version + ' does not match src-extension/manifest.json ' +
      expectedVersion + '. Run npm run build:extension before packaging.',
    );
  }

  if (manifest.background?.service_worker) {
    throw new Error('Firefox build must use background.scripts, not background.service_worker');
  }

  return manifest;
}

function base64url(buffer) {
  return Buffer.from(buffer)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Builds the JWT the AMO API expects.
 *
 * HS256, `iss` = the API key (the "JWT issuer"), signed with the API secret.
 * The lifetime is deliberately short: this token is only used for two requests
 * during a release.
 *
 * Why the hash below is SHA-256 and not a password KDF: this is a message
 * authentication code, not password storage. The API secret is the HMAC *key*,
 * the signed bytes are the public header and payload, and HS256 is the
 * algorithm the AMO API requires -- a verifier given an argon2/bcrypt digest
 * could not check the token at all. CodeQL's js/insufficient-password-hash
 * flags any credential-shaped value that reaches a fast hash, so the alert on
 * this function is a false positive. It is suppressed in place below.
 *
 * Suppression comments must be single-line and sit on the line directly above
 * the alert; an earlier attempt put the marker in this block comment, where the
 * analysis cannot see it. That is why the alert kept coming back.
 */
function createAmoJwt(apiKey, apiSecret) {
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64url(JSON.stringify({
    iss: apiKey,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + 60,
  }));
  const signature = base64url(
    // HS256 is a MAC, not password storage: the "password" the query sees is
    // the JWT issuer that the protocol signs. A KDF digest could not verify it.
    // codeql[js/insufficient-password-hash]
    crypto.createHmac('sha256', apiSecret).update(`${header}.${payload}`).digest(),
  );
  return `${header}.${payload}.${signature}`;
}

/**
 * Checks whether an XPI buffer contains Mozilla's PKCS#7 / manifest signature
 * entries (`META-INF/mozilla.rsa` or `META-INF/mozilla.sf`) in its ZIP central
 * directory.
 */
function hasMozillaSignature(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 22) {
    return false;
  }

  let eocd = -1;
  for (let i = buffer.length - 22; i >= 0 && i >= buffer.length - 22 - 0xffff; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return false;

  const entryCount = buffer.readUInt16LE(eocd + 10);
  let pointer = buffer.readUInt32LE(eocd + 16);

  for (let i = 0; i < entryCount; i++) {
    if (pointer + 46 > buffer.length) return false;
    if (buffer.readUInt32LE(pointer) !== 0x02014b50) return false;

    const nameLength = buffer.readUInt16LE(pointer + 28);
    const extraLength = buffer.readUInt16LE(pointer + 30);
    const commentLength = buffer.readUInt16LE(pointer + 32);
    if (pointer + 46 + nameLength > buffer.length) return false;

    const name = buffer.toString('utf8', pointer + 46, pointer + 46 + nameLength);
    if (/^META-INF\/mozilla\.(rsa|sf)$/i.test(name)) {
      return true;
    }

    pointer += 46 + nameLength + extraLength + commentLength;
  }

  return false;
}

/**
 * Downloads the artifact AMO already signed for this version.
 *
 * Why this exists: AMO accepts a given version exactly once. When desktop releases
 * ship without extension code changes, `src-extension/manifest.json` stays on
 * the already-approved extension version, and this helper retrieves the signed
 * XPI directly from AMO API v5 in seconds instead of resubmitting or waiting on
 * a manual review queue.
 *
 * @returns {Promise<{status: 'signed'|'not_found'|'pending'|'error', httpStatus?: number, fileStatus?: string, bytes?: number, message?: string}>}
 */
async function fetchAlreadySignedXpi(
  apiKey,
  apiSecret,
  guid,
  version,
  destination,
  fetchImpl = globalThis.fetch,
) {
  if (typeof fetchImpl !== 'function') {
    const message = 'This Node.js has no global fetch, so the signed artifact cannot be retrieved.';
    console.error(message);
    return { status: 'error', message };
  }

  if (guid !== EXPECTED_GECKO_ID) {
    const message = 'Refusing to query AMO for unexpected add-on ID.';
    console.error(message);
    return { status: 'error', message };
  }

  let safeVersion;
  try {
    safeVersion = sanitizeNumericVersion(version);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(message);
    return { status: 'error', message };
  }

  const jwt = createAmoJwt(apiKey, apiSecret);
  const versionUrl =
    `${AMO_API_BASE}/addons/addon/${encodeURIComponent(EXPECTED_GECKO_ID)}/versions/${encodeURIComponent(safeVersion)}/`;

  console.log(`\nChecking AMO for existing extension version ${safeVersion}: ${versionUrl}`);
  const metadataResponse = await fetchImpl(versionUrl, {
    headers: { Authorization: `JWT ${jwt}`, Accept: 'application/json' },
  });

  if (metadataResponse.status === 404) {
    return { status: 'not_found', httpStatus: 404 };
  }

  if (!metadataResponse.ok) {
    const message = `AMO version lookup failed with HTTP ${metadataResponse.status}.`;
    console.error(message);
    return { status: 'error', httpStatus: metadataResponse.status, message };
  }

  const metadata = await metadataResponse.json();
  const fileStatus = metadata?.file?.status;

  if (fileStatus === 'unreviewed') {
    const message = `AMO version ${version} is already submitted and awaiting review (status=unreviewed).`;
    console.error(message);
    return { status: 'pending', fileStatus, message };
  }

  if (fileStatus !== 'public') {
    const message = `AMO version ${version} is not signed/public (status=${fileStatus || 'unknown'}).`;
    console.error(message);
    return { status: 'error', fileStatus: fileStatus || 'unknown', message };
  }

  const fileUrl = metadata?.file?.url;
  if (typeof fileUrl !== 'string' || !fileUrl) {
    const message = 'AMO returned no download URL for this version.';
    console.error(message);
    return { status: 'error', fileStatus, message };
  }

  // The download URL comes from a remote API response, so it is checked before
  // it is fetched rather than trusted: HTTPS, and a Mozilla host. A response
  // that points somewhere else is a bug or a compromise, and either way this
  // script must not follow it.
  let parsedFileUrl;
  try {
    parsedFileUrl = new URL(fileUrl);
  } catch {
    const message = 'AMO returned a download URL that is not a URL.';
    console.error(message);
    return { status: 'error', fileStatus, message };
  }
  if (parsedFileUrl.protocol !== 'https:') {
    const message = `Refusing to download the signed XPI over ${parsedFileUrl.protocol}.`;
    console.error(message);
    return { status: 'error', fileStatus, message };
  }
  if (!/(^|\.)mozilla\.org$/i.test(parsedFileUrl.hostname) && !/(^|\.)mozilla\.net$/i.test(parsedFileUrl.hostname)) {
    const message = `Refusing to download the signed XPI from an unexpected host: ${parsedFileUrl.hostname}`;
    console.error(message);
    return { status: 'error', fileStatus, message };
  }

  const fileResponse = await fetchImpl(parsedFileUrl.toString(), { headers: { Authorization: `JWT ${jwt}` } });
  if (!fileResponse.ok) {
    const message = `Downloading the signed XPI failed with HTTP ${fileResponse.status}.`;
    console.error(message);
    return { status: 'error', httpStatus: fileResponse.status, fileStatus, message };
  }

  const bytes = Buffer.from(await fileResponse.arrayBuffer());

  // A signed XPI is a zip carrying META-INF/mozilla.*; refuse unsigned or error payloads.
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    const message = 'The downloaded artifact is not a zip/XPI.';
    console.error(message);
    return { status: 'error', fileStatus, message };
  }
  if (!hasMozillaSignature(bytes)) {
    const message = 'The downloaded artifact is missing Mozilla signature entries (META-INF/mozilla.*).';
    console.error(message);
    return { status: 'error', fileStatus, message };
  }

  fs.mkdirSync(path.dirname(destination), { recursive: true });
  // Downloading an artifact and writing it is this function's entire job. The
  // bytes are constrained before they reach the write: HTTPS, a mozilla.org /
  // mozilla.net host, a ZIP magic number, and Mozilla's META-INF signature
  // entries. CodeQL reports the raw network-to-file path; the checks are the
  // answer, and they cannot be expressed in a way the query recognises.
  // codeql[js/http-to-file-access]
  fs.writeFileSync(destination, bytes);
  console.log(`AMO-signed xpi retrieved (${bytes.length} bytes) and installed as ${path.basename(destination)}`);
  return { status: 'signed', fileStatus, bytes: bytes.length };
}

function isAlreadySignedError(output) {
  return /already exists/i.test(output) || /Submission failed \(2\)/i.test(output);
}

async function main() {
  const extensionVersion = readExtensionVersion();
  const xpiName = `kalderashield-firefox-v${extensionVersion}.xpi`;

  if (!skipBuild) {
    run('npm', ['run', 'build:extension']);
  }

  if (!fs.existsSync(firefoxDistDir)) {
    throw new Error('dist-extension-firefox does not exist. Run npm run build:extension first.');
  }

  fs.mkdirSync(artifactsDir, { recursive: true });
  copyCleanExtension(firefoxDistDir, stagingDir);
  const manifest = assertFirefoxManifest(extensionVersion);
  const guid = manifest.browser_specific_settings.gecko.id;

  run('npx', ['web-ext', 'lint', '--source-dir', stagingDir]);

  if (!shouldSign) {
    run('npx', [
      'web-ext',
      'build',
      '--source-dir',
      stagingDir,
      '--artifacts-dir',
      artifactsDir,
      '--filename',
      xpiName,
      '--overwrite-dest',
    ]);
    console.log(`\nFirefox artifact output: ${artifactsDir}`);
    return;
  }

  const apiKey = process.env.WEB_EXT_API_KEY || process.env.AMO_API_KEY;
  const apiSecret = process.env.WEB_EXT_API_SECRET || process.env.AMO_API_SECRET;

  if (!apiKey || !apiSecret) {
    console.error('Missing AMO credentials.');
    console.error('Set WEB_EXT_API_KEY and WEB_EXT_API_SECRET, or AMO_API_KEY and AMO_API_SECRET.');
    process.exit(1);
  }

  const unsignedPath = path.join(artifactsDir, xpiName);

  // Check AMO first so desktop releases without extension edits reuse the
  // already-approved XPI immediately instead of re-submitting or timing out.
  const existing = await fetchAlreadySignedXpi(
    apiKey,
    apiSecret,
    guid,
    extensionVersion,
    unsignedPath,
  );
  if (existing.status === 'signed') {
    console.log(`Reused already AMO-signed xpi for extension version ${extensionVersion}.`);
    console.log(`\nFirefox artifact output: ${artifactsDir}`);
    return;
  }
  if (existing.status === 'pending') {
    console.error(existing.message || `AMO version ${extensionVersion} is awaiting review.`);
    process.exit(1);
  }
  if (existing.status === 'error' && existing.fileStatus === 'disabled') {
    console.error(
      `AMO version ${extensionVersion} is disabled/rejected; bump src-extension/manifest.json before retrying.`,
    );
    process.exit(1);
  }

  const signArgs = [
    'web-ext',
    'sign',
    '--source-dir',
    stagingDir,
    '--artifacts-dir',
    artifactsDir,
    '--channel',
    channel,
    '--no-input',
  ];

  if (approvalTimeout) {
    signArgs.push('--approval-timeout', approvalTimeout);
  }

  // Pass credentials safely via environment variables to avoid exposing secrets in process lists
  const signEnv = {
    ...process.env,
    WEB_EXT_API_KEY: apiKey,
    WEB_EXT_API_SECRET: apiSecret,
  };

  const signResult = runCapture('npx', signArgs, { env: signEnv });
  const signOutput = `${signResult.stdout}\n${signResult.stderr}`;

  if (signResult.status === 0) {
    // `web-ext sign` has no --filename (that flag is `build`-only), so AMO names
    // the download from the add-on slug: KalderaShield_vault_7-<version>.xpi. Left alone,
    // the unsigned xpiName from the packaging step would sit next to it and both
    // would be uploaded and cosign-signed. Replace the unsigned one.
    const signedXpis = fs
      .readdirSync(artifactsDir)
      .filter((name) => name.endsWith('.xpi') && name !== xpiName);

    if (signedXpis.length === 0) {
      console.error(`AMO signing reported success but no signed .xpi appeared in ${artifactsDir}`);
      process.exit(1);
    }
    if (signedXpis.length > 1) {
      console.error(`Expected exactly one signed .xpi, found: ${signedXpis.join(', ')}`);
      process.exit(1);
    }

    const signedPath = path.join(artifactsDir, signedXpis[0]);
    if (!hasMozillaSignature(fs.readFileSync(signedPath))) {
      console.error(`Downloaded ${signedXpis[0]} is missing Mozilla signature entries (META-INF/mozilla.*).`);
      process.exit(1);
    }

    fs.rmSync(unsignedPath, { force: true });
    if (signedXpis[0] !== xpiName) {
      fs.renameSync(signedPath, unsignedPath);
    }
    console.log(`AMO-signed xpi installed as ${xpiName}`);
    console.log(`\nFirefox artifact output: ${artifactsDir}`);
    return;
  }

  // Race-condition fallback: if AMO reports this version already exists, try
  // fetching it again before giving up.
  if (isAlreadySignedError(signOutput)) {
    const recovered = await fetchAlreadySignedXpi(
      apiKey,
      apiSecret,
      guid,
      extensionVersion,
      unsignedPath,
    );
    if (recovered.status === 'signed') {
      console.log(`\nFirefox artifact output: ${artifactsDir}`);
      return;
    }
    console.error(
      recovered.message || 'AMO has this version signed, but the signed artifact could not be retrieved.',
    );
  }

  // Any other failure is reported as it happened; the caller decides whether to
  // publish the unsigned package.
  process.exit(signResult.status || 1);
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}

// Exported for the tests: the JWT is security-relevant and a wrong base64url
// alphabet would only fail at AMO, on release day.
module.exports = {
  createAmoJwt,
  isAlreadySignedError,
  hasMozillaSignature,
  fetchAlreadySignedXpi,
  readExtensionVersion,
};
