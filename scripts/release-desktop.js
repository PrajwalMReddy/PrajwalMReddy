/**
 * Prepares a release of the desktop app: builds the installers, signs them, and writes the list
 * (latest.json) that installed apps read to find updates. Publishing it is a separate step.
 *   npm run desktop:release                    everything
 *   npm run desktop:release -- --skip-build    only sign what is already built
 *
 * The signing key stays outside the project: ~/.tauri/prajwal-reddy-desktop.key, or the file named
 * in DESKTOP_SIGNING_KEY. Installed apps accept only updates signed with it.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const REPOSITORY = 'https://github.com/PrajwalMReddy/PrajwalMReddy';
const desktop = path.join(__dirname, '..', 'desktop');
const key = process.env.DESKTOP_SIGNING_KEY || path.join(os.homedir(), '.tauri', 'prajwal-reddy-desktop.key');
const [, version] = fs.readFileSync(path.join(desktop, 'Cargo.toml'), 'utf8').match(/^version = "(.+)"/m);
const tag = `desktop-v${version}`;

function fail(message) {
    console.error(message);
    process.exit(1);
}

function run(command, args, env = {}) {
    const { status, error } = spawnSync(command, args, { stdio: 'inherit', env: { ...process.env, ...env } });
    if (status !== 0) fail(error ? error.message : `Stopped: ${path.basename(args[0])} failed.`);
}

if (!fs.existsSync(key)) fail(`The signing key is not at ${key}. Put your backup there, or set DESKTOP_SIGNING_KEY.`);

if (!process.argv.includes('--skip-build')) {
    const build = path.join(__dirname, 'build-desktop.js');
    run(process.execPath, [build]);
    run(process.execPath, [build, '--linux']);
}

// The installers build-desktop.js makes, and who each is for
const files = [
    [`prajwal-reddy-${version}-windows-setup.exe`, 'windows-x86_64-nsis'],
    [`prajwal-reddy-${version}-linux.deb`, 'linux-x86_64-deb'],
    [`prajwal-reddy-${version}-linux.rpm`, 'linux-x86_64-rpm'],
];
const out = path.join(desktop, 'release', tag);

const platforms = {};
for (const [name, platform] of files) {
    const file = path.join(out, name);
    if (!fs.existsSync(file)) fail(`${file} is missing. Run without --skip-build.`);
    const signed = spawnSync(
        `npx --yes @tauri-apps/cli@2.13.1 signer sign -f "${key}" --app-version ${version} "${file}"`,
        { shell: true, encoding: 'utf8', env: { TAURI_SIGNING_PRIVATE_KEY_PASSWORD: '', ...process.env } },
    );
    if (signed.status !== 0) fail(signed.stderr);
    // The signature travels inside latest.json
    const signature = fs.readFileSync(`${file}.sig`, 'utf8').trim();
    fs.rmSync(`${file}.sig`);
    platforms[platform] = { signature, url: `${REPOSITORY}/releases/download/${tag}/${name}` };
}
const list = { version, pub_date: new Date().toISOString(), platforms };
fs.writeFileSync(path.join(out, 'latest.json'), `${JSON.stringify(list, null, 2)}\n`);

console.log(`
Ready in ${out}
To publish: open ${REPOSITORY}/releases/new?tag=${tag}&title=Desktop+app+${version}
add all four files from that folder, keep "Set as the latest release" on, and press Publish.`);
