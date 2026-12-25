/**
 * Builds the desktop app (desktop/) and puts its installers in desktop/release/desktop-v<version>/.
 *   npm run desktop:build              Windows installer
 *   npm run desktop:build -- --linux   Linux packages (.deb and .rpm), in Docker
 *
 * Compiler output goes to ~/.cache instead of the project, which lives in a synced folder:
 * it is several GB, and syncing it would slow every build.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const desktop = path.join(__dirname, '..', 'desktop');
const [, version] = fs.readFileSync(path.join(desktop, 'Cargo.toml'), 'utf8').match(/^version = "(.+)"/m);
const folder = `release/desktop-v${version}`;
const release = path.join(desktop, folder);
const name = `prajwal-reddy-${version}`; // Without spaces, which GitHub changes
fs.mkdirSync(release, { recursive: true });
// Its signatures are for the installers being replaced
fs.rmSync(path.join(release, 'latest.json'), { force: true });

function run(command, args, options = {}) {
    const { status, error } = spawnSync(command, args, { cwd: desktop, stdio: 'inherit', ...options });
    if (error) console.error(error.message);
    if (status !== 0) process.exit(status || 1);
}

if (process.argv.includes('--linux')) {
    const image = 'prajwal-desktop-linux';
    run('docker', ['build', '-t', image, '-f', 'linux.Dockerfile', '.']);
    // Docker volumes keep the downloads and compiler output, so later builds are quick
    run('docker', [
        'run', '--rm',
        '-v', `${desktop}:/app`,
        '-v', 'prajwal-cargo:/root/.cargo/registry',
        '-v', 'prajwal-target:/target',
        '-e', 'CARGO_TARGET_DIR=/target',
        image, 'sh', '-c',
        'rm -rf /target/release/bundle && cargo tauri build --bundles deb,rpm'
            + ` && cp /target/release/bundle/deb/*.deb ${folder}/${name}-linux.deb`
            + ` && cp /target/release/bundle/rpm/*.rpm ${folder}/${name}-linux.rpm`,
    ]);
} else {
    const target = process.env.CARGO_TARGET_DIR || path.join(os.homedir(), '.cache', 'prajwal-desktop');
    run('npx --yes @tauri-apps/cli@2.13.1 build', [], {
        env: { ...process.env, CARGO_TARGET_DIR: target },
        shell: true,
    });
    const built = path.join(target, 'release', 'bundle', 'nsis', `Prajwal Reddy_${version}_x64-setup.exe`);
    fs.copyFileSync(built, path.join(release, `${name}-windows-setup.exe`));
}
console.log(`Installers are in ${release}`);
