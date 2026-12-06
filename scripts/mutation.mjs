// Renderer mutation testing: runs StrykerJS on the renderer lines a branch
// changed and fails when any file's total score is below the bar.
//
//   npm run mutation                          changed lines since origin/main
//   npm run mutation -- --base <ref>          changed lines since <ref>
//   npm run mutation -- --mutate <spec>       Stryker's --mutate, verbatim
//   npm run mutation -- --min <score>         per-file bar, 0-100 (default 80;
//                                             100: any survivor fails)
//   npm run mutation -- --shard <i>/<n>       run only shard i of n (1 <= i <= n);
//                                             a file is never split: files go
//                                             heaviest first (by lines to
//                                             mutate) into the lightest shard
//   npm run mutation -- --plan                print {"shards","files","lines"}
//                                             as one JSON line and run nothing;
//                                             shards = min(16, files, ceil(lines / 300)),
//                                             0 when there is nothing to mutate
//                                             (not combinable with --shard)
//
// Scope: `src/**/*.ts` only; `src/app/index.js` is out because Stryker's bundled
// Babel 8 cannot load the project's Babel 7 preset.
//
// Exit 0: every file passes, or nothing to mutate · 1: a file is below the
// bar · 2: nothing was graded (Stryker failed, bad flag, unknown ref, a
// `--mutate` entry with no source behind it).

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { runMutation } from './mutation-run.cjs';

const RENDERER_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const runStryker = (mutateSpec) => {
    const requireFromHere = createRequire(import.meta.url);
    const corePackagePath = requireFromHere.resolve('@stryker-mutator/core/package.json');
    const strykerBin = path.join(
        path.dirname(corePackagePath),
        JSON.parse(fs.readFileSync(corePackagePath, 'utf8')).bin.stryker,
    );
    const run = spawnSync(process.execPath, [strykerBin, 'run', '--mutate', mutateSpec], {
        cwd: RENDERER_DIR,
        stdio: 'inherit',
    });
    return run.status ?? 1;
};

process.exitCode = runMutation(process.argv.slice(2), { rendererDir: RENDERER_DIR, runStryker });
