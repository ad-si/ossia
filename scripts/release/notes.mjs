import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { runGit } from './git.mjs';
import { installationNotes } from './install-notes.mjs';
import { parseTag } from './version.mjs';

export const CHINESE_MARKER = '<!-- lang:zh -->';
export const INTERNAL_ONLY_MARKER = '<!-- ossia:internal-only -->';
const COMMIT_LOG_FORMAT = '--pretty=format:### %h%n**Subject:** %s%n%n%b';
const CATEGORY_PAIRS = [
  ['Features', '新功能'],
  ['Improvements', '改进'],
  ['Bug Fixes', '错误修复'],
];
const MAINTENANCE_ONLY_MESSAGES = {
  english:
    'This release contains internal maintenance only; app features and behavior remain unchanged.',
  chinese: '本次更新仅内部维护，应用功能和使用方式保持不变。',
};

function required(value, name) {
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function responseError(label, status, body) {
  return new Error(`${label} returned HTTP ${status}: ${body.slice(0, 500)}`);
}

async function deepSeekText(prompt, apiKey, fetchImpl, label) {
  required(apiKey, 'DEEPSEEK_API_KEY');
  const response = await fetchImpl('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'deepseek-flash',
      messages: [{ role: 'user', content: prompt }],
    }),
  });
  if (!response.ok) {
    throw responseError(`DeepSeek ${label}`, response.status, await response.text());
  }
  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content;
  return required(typeof text === 'string' ? text.trim() : '', `DeepSeek ${label}`);
}

/** Append fixed localized installation instructions and join the language sections. */
export function composeNotes(english, chinese) {
  const en = required(english.trim(), 'English release notes');
  const zh = required(chinese.trim(), 'Chinese release notes');
  return (
    [en, installationNotes('en'), CHINESE_MARKER, zh, installationNotes('zh')]
      .filter(Boolean)
      .join('\n\n') + '\n'
  );
}

function categoryHeadings(markdown, labels) {
  const headings = [...markdown.matchAll(/^## (.+)$/gm)].map((match) => match[1].trim());
  const expected = labels.filter((label) => headings.includes(label));
  if (
    headings.length === 0 ||
    headings.length !== expected.length ||
    headings.some((heading, index) => heading !== expected[index])
  ) {
    throw new Error(
      `release notes must use only these level-2 headings in order: ${labels.join(', ')}`,
    );
  }
  return headings;
}

/** Split and validate the bilingual Markdown returned by DeepSeek. */
export function splitBilingualNotes(markdown) {
  const sections = required(markdown.trim(), 'DeepSeek bilingual changelog').split(CHINESE_MARKER);
  if (sections.length !== 2) {
    throw new Error(`DeepSeek changelog must contain exactly one ${CHINESE_MARKER} separator`);
  }
  const [english, chinese] = sections.map((section) =>
    required(section.trim(), 'changelog section'),
  );
  if (
    english === `${INTERNAL_ONLY_MARKER}\n\n${MAINTENANCE_ONLY_MESSAGES.english}` &&
    chinese === MAINTENANCE_ONLY_MESSAGES.chinese
  ) {
    return [english, chinese];
  }
  const englishHeadings = categoryHeadings(
    english,
    CATEGORY_PAIRS.map(([label]) => label),
  );
  const chineseHeadings = categoryHeadings(
    chinese,
    CATEGORY_PAIRS.map(([, label]) => label),
  );
  const expectedChinese = englishHeadings.map(
    (heading) => CATEGORY_PAIRS.find(([englishLabel]) => englishLabel === heading)[1],
  );
  if (
    chineseHeadings.length !== expectedChinese.length ||
    chineseHeadings.some((heading, index) => heading !== expectedChinese[index])
  ) {
    throw new Error('English and Chinese changelog categories must correspond');
  }
  return [english, chinese];
}

/** Generate bilingual notes since the latest stable release, or from all history. */
export async function generateBilingualChangelog({
  tag,
  previousTag = '',
  apiKey,
  fetchImpl = fetch,
  runGit: git = runGit,
}) {
  required(tag, 'RELEASE_TAG');
  required(apiKey, 'DEEPSEEK_API_KEY');
  parseTag(tag);
  if (previousTag) parseTag(previousTag);

  const range = previousTag ? `${previousTag}..${tag}` : tag;
  const commits = required(
    (await git(['log', range, COMMIT_LOG_FORMAT, '--no-merges'])).trim(),
    'release commit list',
  );
  const prompt = `Generate English and Simplified Chinese release notes together from the Git commits below.

Use only facts explicitly present in each commit subject or body. Do not invent behavior, scope, impact, or benefits. The commit type is a hint, but the user-visible impact decides the category. Both languages must describe exactly the same changes, one bullet for one bullet, with no additions, omissions, merges, or reclassification between languages.

Write the English section first. Use only these level-2 headings, in this order and only when non-empty:
## Features
## Improvements
## Bug Fixes

After the complete English section, output this exact separator exactly once on its own line:
${CHINESE_MARKER}

Then write the Simplified Chinese section with exactly these corresponding level-2 headings, in the same order and only when non-empty:
## 新功能
## 改进
## 错误修复

In the Chinese section, preserve product names and user-facing terms needed to understand or use a change.

Classify entries as follows:
- Features: newly added user-facing capabilities or workflows.
- Improvements: enhancements to existing behavior, usability, performance, reliability, or public documentation.
- Bug Fixes: incorrect behavior that was corrected.

Omit a section entirely when it has no changes. Do not create any other section or heading.

Write for someone using Ossia, not someone maintaining its code. For each change, lead with what users can now do or the problem they encountered; name the affected action and relevant conditions when supported by the commits. Keep each bullet to one short, natural sentence about one change. Do not claim a broader fix, invent a symptom, or turn an uncertain improvement into a guarantee.

Choose details that help users recognize or use the change. Omit implementation mechanisms, configuration internals, diagnostic behavior, accessibility implementation, layout minutiae, and other details that do not change what the reader needs to know. Keep product names and technical or music terms when users need them; otherwise use ordinary words. In Chinese, write natural, concise Chinese rather than translating technical phrasing literally. Apply the same standard to English. Avoid vague statements such as "improved the workflow" or "updated documentation"; say what changed instead. Prefer relevant facts from the commit body over copying a vague subject or summarizing every detail.

Examples of the desired level of detail (illustrations only; do not include them unless supported by the release commits):
- Instead of explaining login shell PATH retries when an Agent runtime is missing, write: "Fix an issue where Agent or Pi could not be found or started in some cases." / "修复部分情况下无法找到或启动 Agent、Pi 的问题。"
- Instead of listing copyable configuration, resource paths, localization, and error states, write: "Use the guide to connect an Agent manually when automatic setup is unavailable." / "无法自动连接 Agent 时，可按指引手动配置。"
- Instead of describing how a fallback dialog is positioned, write: "Fix dialog display issues on older macOS versions." / "修复旧版 macOS 上部分对话框显示异常的问题。"

Merge related commits into one bullet. Omit repository-only, build-only, test-only, CI-only, and internal agent or contributor configuration changes. Omit details that only help a maintainer locate, debug, or verify a change, including commit hashes, file paths, implementation details, and tests.

If no user-visible change remains after applying these rules, output exactly:
${INTERNAL_ONLY_MARKER}

${MAINTENANCE_ONLY_MESSAGES.english}

${CHINESE_MARKER}

${MAINTENANCE_ONLY_MESSAGES.chinese}

Output only the two Markdown language sections and the exact separator. Do not add a title, preamble, code fence, English-language marker, installation instructions, acknowledgments, or any other text.

# Release context

- Release: ${tag}
- Previous stable release: ${previousTag || 'none'}
- Commit range: ${range}

# Commits

${commits}`;
  return deepSeekText(prompt, apiKey, fetchImpl, 'bilingual changelog');
}

export async function generateBilingualNotes({
  tag,
  previousTag = '',
  apiKey,
  fetchImpl = fetch,
  runGit: git = runGit,
}) {
  const bilingual = await generateBilingualChangelog({
    tag,
    previousTag,
    apiKey,
    fetchImpl,
    runGit: git,
  });
  const [english, chinese] = splitBilingualNotes(bilingual);
  return composeNotes(english, chinese);
}

async function main(argv) {
  const outIndex = argv.indexOf('--out');
  const out = outIndex === -1 ? 'release-notes.md' : argv[outIndex + 1];
  if (!out) throw new Error('--out needs a file path');

  const tag = required(process.env.RELEASE_TAG, 'RELEASE_TAG');
  const notes = await generateBilingualNotes({
    tag,
    previousTag: process.env.PREVIOUS_RELEASE_TAG,
    apiKey: process.env.DEEPSEEK_API_KEY,
  });
  await writeFile(out, notes);
  console.log(`wrote ${out}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`release notes: ${error.message}`);
    process.exitCode = 1;
  });
}
