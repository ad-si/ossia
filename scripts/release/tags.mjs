import { appendFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { runGit } from './git.mjs';
import { isNewerTag, isReleaseTag, parseTag } from './version.mjs';

export function highestTag(tags) {
  return tags
    .filter(isReleaseTag)
    .reduce((highest, tag) => (!highest || isNewerTag(tag, highest) ? tag : highest), null);
}

async function refresh(root) {
  await runGit(
    ['fetch', '--tags', '--force', 'origin', '+refs/heads/main:refs/remotes/origin/main'],
    root,
  );
}

/** Refresh remote state and reject publication of a tag superseded by a higher version. */
export async function isCurrentRelease(tag, root = process.cwd()) {
  parseTag(tag);
  await refresh(root);
  const tags = (await runGit(['tag', '--list'], root)).trim().split('\n');
  if (!tags.includes(tag)) throw new Error(`missing release tag ${tag}`);
  return highestTag(tags) === tag;
}

async function main([command, value]) {
  let result;
  if (command === 'current') {
    result = { current: String(await isCurrentRelease(value)) };
  } else {
    throw new Error('usage: tags.mjs current TAG');
  }
  console.log(JSON.stringify(result));
  if (process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      Object.entries(result)
        .map(([key, output]) => `${key}=${output}\n`)
        .join(''),
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`release tags: ${error.message}`);
    process.exitCode = 1;
  });
}
