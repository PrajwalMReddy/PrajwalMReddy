/**
 * Builds the desktop app (desktop/) and puts its installers in desktop/release/.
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
const release = path.join(desktop, 'release');
fs.mkdirSync(release, { recursive: true });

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
            + ' && cp /target/release/bundle/deb/*.deb /target/release/bundle/rpm/*.rpm release/',
    ]);
} else {
    const target = process.env.CARGO_TARGET_DIR || path.join(os.homedir(), '.cache', 'prajwal-desktop');
    run('npx --yes @tauri-apps/cli@2.13.1 build', [], {
        env: { ...process.env, CARGO_TARGET_DIR: target },
        shell: true,
    });
    const [, version] = fs.readFileSync(path.join(desktop, 'Cargo.toml'), 'utf8').match(/^version = "(.+)"/m);
    const name = `Prajwal Reddy_${version}_x64-setup.exe`;
    fs.copyFileSync(path.join(target, 'release', 'bundle', 'nsis', name), path.join(release, name));
}
console.log(`Installers are in ${release}`);
