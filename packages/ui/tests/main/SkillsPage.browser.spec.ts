import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { mockManagement } from './management.ts';

async function openSkills(page: import('@playwright/test').Page, reorder = false) {
  await mockManagement(page);
  await page.goto('/main.html');
  await page.evaluate((reorderGroups) => {
    const internals = (
      window as unknown as {
        __TAURI_INTERNALS__: { invoke: (command: string, args?: unknown) => Promise<unknown> };
      }
    ).__TAURI_INTERNALS__;
    const original = internals.invoke;
    const titles: Record<string, { 'zh-CN': string; 'en-US': string }> = {
      'create-score': { 'zh-CN': '查找公开乐谱', 'en-US': 'Find publicly available scores' },
      'import-musicxml': { 'zh-CN': '导入 MusicXML 文件', 'en-US': 'Import a MusicXML file' },
      'import-midi': { 'zh-CN': '导入 MIDI 文件', 'en-US': 'Import a MIDI file' },
    };
    const existingScores: Record<string, string> = {
      'read-passage': 'read-passage',
      'analyze-key-transpose': 'analyze-key-transpose',
      'analyze-harmony': 'analyze-harmony',
      'arrange-four-hands': 'analyze-key',
      'arrange-guitar': 'arrange-guitar',
      'arrange-jianpu': 'arrange-jianpu',
      'compose-melody': 'export-musicxml',
      'make-score-handout': 'read-passage',
      'export-pdf': 'export-musicxml',
      'export-svg': 'export-musicxml',
    };
    const attachments: Record<string, string> = {
      'import-image': '校园晨曲-倾斜照片.jpg',
      'import-pdf': 'input.pdf',
      'import-musicxml': '校园晨曲-带歌词.musicxml',
      'import-midi': '黄昏练习-合奏.mid',
    };
    const groups = [
      {
        category: 'create',
        skills: ['create-score', 'import-image', 'import-pdf', 'import-musicxml', 'import-midi'],
      },
      { category: 'learn', skills: ['read-passage', 'analyze-key-transpose', 'analyze-harmony'] },
      { category: 'arrange', skills: ['arrange-four-hands', 'arrange-guitar'] },
      { category: 'convert', skills: ['arrange-jianpu'] },
      { category: 'compose', skills: ['compose-melody', 'compose-piano'] },
      { category: 'teach', skills: ['make-score-handout'] },
      { category: 'export', skills: ['export-pdf', 'export-svg'] },
    ].map((group) => ({
      category: group.category,
      skills: group.skills.map((id) => ({
        id,
        title: titles[id] ?? { 'zh-CN': id, 'en-US': id },
        description: { 'zh-CN': '技能描述', 'en-US': 'Skill description' },
        turns: [
          {
            prompt: {
              'zh-CN': id === 'create-score' ? '创建乐谱：《羊儿可以安静地吃草》，BWV 208。' : id,
              'en-US': id,
            },
            reply: { 'zh-CN': '已创建乐谱并检查谱面。', 'en-US': 'Score created.' },
            promptImage: id === 'import-image' ? 'import-image/assets/photo.webp' : null,
            scoreImage:
              id === 'read-passage' || id === 'make-score-handout' || id.startsWith('export-')
                ? null
                : `${id}/assets/${id === 'analyze-harmony' ? 'first.webp' : 'result.webp'}`,
            scoreTitle:
              id === 'read-passage' || id === 'make-score-handout' || id.startsWith('export-')
                ? null
                : '示例乐谱',
            image: id === 'make-score-handout' ? 'make-score-handout/assets/crop.webp' : null,
            files:
              id === 'export-pdf'
                ? ['校园晨曲-第二页.pdf']
                : id === 'export-svg'
                  ? ['校园晨曲-示例原稿-第一页.svg']
                  : [],
            filePreviews:
              id === 'export-pdf'
                ? [
                    {
                      name: '校园晨曲-第二页.pdf',
                      pages: ['export-pdf/assets/page-two-pdf-1.webp'],
                    },
                  ]
                : [],
          },
          {
            prompt: { 'zh-CN': '请再检查一下。', 'en-US': 'Please check again.' },
            reply: { 'zh-CN': '确认是 K.1a；第 5 小节改为 2/4。', 'en-US': 'Checked.' },
            promptImage:
              id === 'import-image' ? 'jianpu-to-staff/assets/handwritten-input.webp' : null,
            scoreImage: id === 'analyze-harmony' ? 'analyze-harmony/assets/result.webp' : null,
            scoreTitle: id === 'analyze-harmony' ? '示例乐谱' : null,
            image:
              id === 'make-score-handout' ? 'make-score-handout/assets/vector-render.webp' : null,
            files: id === 'export-pdf' ? ['校园晨曲-完整乐谱.pdf'] : [],
            filePreviews:
              id === 'export-pdf'
                ? [
                    {
                      name: '校园晨曲-完整乐谱.pdf',
                      pages: [
                        'export-pdf/assets/full-pdf-1.webp',
                        'export-pdf/assets/full-pdf-2.webp',
                      ],
                    },
                  ]
                : [],
          },
        ],
        attachment: attachments[id] ?? null,
        attachmentPreview: id === 'import-pdf' ? ['import-pdf/assets/source-pdf-1.webp'] : [],
        initialScore: existingScores[id]
          ? `${existingScores[id]}/assets/${id === 'analyze-harmony' ? 'input.webp' : 'result.webp'}`
          : null,
      })),
    }));
    if (reorderGroups) {
      groups.reverse();
      for (const group of groups) group.skills.reverse();
    }
    const state: {
      added: string[];
      builtin: {
        name: string;
        title: string | null;
        description: string;
        defaultDescription: string | null;
        content: string;
        enabled: boolean;
      }[];
      custom: {
        name: string;
        title: string | null;
        description: string;
        defaultDescription: string | null;
        content: string;
        enabled: boolean;
      }[];
      groups: typeof groups;
    } = {
      added: [],
      builtin: [],
      custom: [],
      groups,
    };
    internals.invoke = async (command, args) => {
      if (command === 'management_skills_state') return structuredClone(state);
      if (command === 'management_skills_change') {
        const change = (
          args as {
            change: {
              action: string;
              name?: string;
              title?: string | null;
              description?: string;
              body?: string;
              enabled?: boolean;
            };
          }
        ).change;
        if (change.action === 'add') {
          state.added.push(change.name!);
          state.builtin.push({
            name: change.name!,
            title: null,
            description: 'Built-in description',
            defaultDescription: 'Built-in description',
            content: `---\nname: ${change.name!}\ndescription: Built-in description\n---\n\nBuilt-in instructions`,
            enabled: true,
          });
        }
        if (change.action === 'remove') {
          state.added = state.added.filter((name) => name !== change.name);
          state.builtin = state.builtin.filter((skill) => skill.name !== change.name);
        }
        if (change.action === 'create-managed') {
          if (change.title === 'bad') throw new Error('Storage failure');
          state.custom.push({
            name: 'custom-123',
            title: change.title!,
            description: change.description!,
            defaultDescription: null,
            content: `---\nname: custom-123\n---\n\n${change.body!}`,
            enabled: true,
          });
        }
        if (change.action === 'update-managed') {
          const skill = [...state.custom, ...state.builtin].find(
            (item) => item.name === change.name,
          )!;
          skill.content = `---\nname: ${skill.name}\n---\n\n${change.body!}`;
          skill.description = change.description!;
          skill.title = change.title ?? skill.title;
        }
        if (change.action === 'set-enabled')
          [...state.custom, ...state.builtin].find((skill) => skill.name === change.name)!.enabled =
            !!change.enabled;
        if (change.action === 'delete')
          state.custom = state.custom.filter((skill) => skill.name !== change.name);
        return structuredClone(state);
      }
      return original(command, args);
    };
  }, reorder);
  await page.getByRole('button', { name: '技能', exact: true }).click();
}

test('renders group and skill order from the index', async ({ page }) => {
  await openSkills(page, true);
  await expect(page.locator('.skills-group > h2')).toHaveText([
    '导出',
    '教学',
    '创作',
    '转谱与分谱',
    '改编',
    '学习',
    '找谱与导入',
  ]);
  await expect(page.locator('.skills-example-button').first()).toContainText('export-svg');
});

test('opens the demonstration directly and returns focus to the skill', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const skill = page.getByRole('button', { name: '查找公开乐谱 技能描述' });
  await skill.hover();
  await expect(skill.locator('..').getByRole('button', { name: '演示', exact: true })).toHaveCount(
    0,
  );
  await skill.focus();
  await page.keyboard.press('Enter');
  const demo = page.getByRole('dialog', { name: /查找公开乐谱案例演示/ });
  await expect(demo.getByRole('heading')).toBeFocused();
  await expect(demo.getByRole('button', { name: '关闭' })).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );
  await page.keyboard.press('Escape');
  await expect(demo).not.toBeVisible();
  await expect(skill).toBeFocused();
});

test('editing an unchanged built-in translation preserves the installed instructions', async ({
  page,
}) => {
  await openSkills(page);
  await page
    .getByRole('button', { name: '查找公开乐谱 技能描述' })
    .locator('..')
    .getByRole('button', { name: '添加' })
    .click();
  const original = readFileSync(
    new URL('../../../ossia-backend/resources/skills/create-score/SKILL.md', import.meta.url),
    'utf8',
  );
  const originalBody = original.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n(?:\r?\n)?/, '');
  await page.evaluate(async (body) => {
    const internals = (
      window as unknown as {
        __TAURI_INTERNALS__: { invoke: (command: string, args?: unknown) => Promise<unknown> };
      }
    ).__TAURI_INTERNALS__;
    await internals.invoke('management_skills_change', {
      change: {
        action: 'update-managed',
        name: 'create-score',
        description: 'Built-in description',
        body,
      },
    });
    window.dispatchEvent(new Event('focus'));
  }, originalBody);
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  const mine = page.getByRole('dialog', { name: '我的技能' });
  await mine.getByRole('button', { name: '查找公开乐谱 技能描述' }).click();
  const editor = page.getByRole('dialog', { name: '编辑技能' });
  await expect(editor.getByLabel('内容')).toHaveValue(/查找公开乐谱/);
  await expect(editor.getByLabel('描述')).toHaveValue('技能描述');
  await editor.getByRole('button', { name: '保存', exact: true }).click();
  await expect(editor).not.toBeVisible();
  const saved = await page.evaluate(async () => {
    const internals = (
      window as unknown as {
        __TAURI_INTERNALS__: {
          invoke: (
            command: string,
          ) => Promise<{ builtin: { content: string; description: string }[] }>;
        };
      }
    ).__TAURI_INTERNALS__;
    return (await internals.invoke('management_skills_state')).builtin[0];
  });
  expect(saved?.content).toContain(originalBody);
  expect(saved?.description).toBe('Built-in description');
});

test('demonstrates, adds and removes built-in skills in my skills', async ({ page }) => {
  await openSkills(page);
  const prompt = page.getByRole('button', { name: '查找公开乐谱 技能描述' });
  await expect(prompt).toBeVisible();
  await page.getByRole('button', { name: '改编', exact: true }).click();
  await expect(page.getByRole('heading', { name: '改编', exact: true })).toBeVisible();
  await page.waitForTimeout(800);
  await page.locator('.page-content').evaluate((container) => {
    container.scrollTop = 0;
  });
  await page.locator('.page-content').evaluate((container) => {
    container.dispatchEvent(new WheelEvent('wheel'));
    container.scrollTop = container.scrollHeight;
  });
  await expect(page.getByRole('button', { name: '导出', exact: true })).toHaveAttribute(
    'aria-current',
    'location',
  );
  await prompt.click();
  const dialog = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
  await expect(dialog).toBeVisible();
  await expect(page.locator('.skills-form-dialog')).not.toHaveAttribute('open', '');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(dialog.locator('.skills-demo-browser')).toHaveCount(0);
  const input = dialog.locator('.skills-demo-input');
  await expect.poll(() => input.locator('.skills-demo-input-text').textContent()).not.toBe('');
  const inputBox = await input.boundingBox();
  const textBox = await input.locator('.skills-demo-input-text').boundingBox();
  expect(textBox!.y - inputBox!.y).toBeLessThan(20);
  const sendBox = await input.getByRole('button', { name: '发送' }).boundingBox();
  const arrowBox = await input.getByRole('button', { name: '发送' }).locator('svg').boundingBox();
  expect(arrowBox!.x + arrowBox!.width / 2).toBeCloseTo(sendBox!.x + sendBox!.width / 2, 0);
  expect(arrowBox!.y + arrowBox!.height / 2).toBeCloseTo(sendBox!.y + sendBox!.height / 2, 0);
  await dialog.getByRole('button', { name: '跳过' }).click();
  await expect(dialog.locator('.skills-demo-browser-empty')).toHaveCount(0);
  const replyBox = await dialog.locator('.skills-demo-reply').first().boundingBox();
  const messagesBox = await dialog.locator('.skills-demo-messages').boundingBox();
  expect(replyBox!.x).toBeCloseTo(messagesBox!.x, 0);
  await expect(dialog.getByRole('img', { name: '成品乐谱' })).toBeVisible();
  await expect
    .poll(() =>
      dialog
        .getByRole('img', { name: '成品乐谱' })
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(prompt).toBeFocused();
  await prompt.locator('..').getByRole('button', { name: '添加' }).click();
  await prompt.hover();
  await expect(prompt.locator('..').getByText('已添加')).toBeVisible();
  await expect(page.getByText('已添加至我的技能。')).toBeVisible();
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  const mine = page.getByRole('dialog', { name: '我的技能' });
  await expect(
    mine.getByText('Agent 会自动使用这里的技能。你也可以让 Agent 创建、修改、删除、启停技能。'),
  ).toBeVisible();
  await expect(mine.getByText('查找公开乐谱', { exact: true })).toBeVisible();
  await expect(mine.getByText('技能描述')).toBeVisible();
  const builtinToggle = mine.getByRole('switch', { name: '查找公开乐谱' });
  await expect(mine.getByRole('button', { name: '删除技能 查找公开乐谱' })).toHaveCSS(
    'border-top-width',
    '0px',
  );
  await builtinToggle.click();
  await expect(builtinToggle).toHaveAttribute('aria-checked', 'false');
  await mine.getByRole('button', { name: '查找公开乐谱 技能描述' }).click();
  const editBuiltin = page.getByRole('dialog', { name: '编辑技能' });
  await expect(editBuiltin.getByText('可以让 Agent 替你总结、修改、优化技能。')).toBeVisible();
  await expect(editBuiltin.getByLabel('技能名称')).toHaveValue('查找公开乐谱');
  await expect(editBuiltin.getByLabel('内容')).toHaveValue('Built-in instructions');
  const mineWidth = await mine.evaluate((node) => node.clientWidth);
  expect(await editBuiltin.evaluate((node) => node.clientWidth)).toBeGreaterThan(mineWidth);
  await expect
    .poll(() =>
      editBuiltin.evaluate((node) => getComputedStyle(node, '::backdrop').backgroundColor),
    )
    .toBe('rgba(0, 0, 0, 0.44)');
  await editBuiltin.getByLabel('技能名称').fill('我的创建技能');
  await editBuiltin.getByLabel('描述').fill('自定义内置描述');
  await editBuiltin.getByLabel('内容').fill('Updated built-in instructions');
  await editBuiltin.getByRole('button', { name: '保存', exact: true }).click();
  await expect(editBuiltin).not.toBeVisible();
  await expect(mine.getByText('自定义内置描述')).toBeVisible();
  const renamedToggle = mine.getByRole('switch', { name: '我的创建技能' });
  await expect(renamedToggle).toHaveAttribute('aria-checked', 'false');
  await renamedToggle.click();
  await expect(renamedToggle).toHaveAttribute('aria-checked', 'true');
  await mine.getByRole('button', { name: '删除技能 我的创建技能' }).click();
  await mine.getByRole('button', { name: '确认删除 我的创建技能' }).click();
  await expect(mine.getByText('可以让 Agent 添加技能到此处。')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(prompt.locator('..').getByRole('button', { name: '添加' })).toBeVisible();
});

test('category navigation and actions stick while headings scroll', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 560 });
  await openSkills(page);
  const container = page.locator('.page-content');
  const toolbar = page.locator('.skills-toolbar');
  const heading = page.getByRole('heading', { name: '找谱与导入', exact: true });
  const navButton = page.getByRole('button', { name: '找谱与导入', exact: true });
  const [initialBar, initialTab] = await Promise.all([
    toolbar.boundingBox(),
    navButton.boundingBox(),
  ]);
  expect(
    Math.abs(initialBar!.y + initialBar!.height - initialTab!.y - initialTab!.height),
  ).toBeLessThan(2);
  await container.evaluate((element) => {
    element.scrollTop = 250;
  });
  const [box, bar, title] = await Promise.all([
    container.boundingBox(),
    toolbar.boundingBox(),
    heading.boundingBox(),
  ]);
  expect(Math.abs(bar!.y - box!.y)).toBeLessThan(2);
  expect(title!.y).toBeLessThan(bar!.y);
  await expect(page.getByRole('button', { name: '我的技能', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: '自定义技能' })).toHaveCount(0);
});

test('overflowing categories stay scrollable and keyboard accessible', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 560 });
  await openSkills(page);
  await page.evaluate(() =>
    (window as unknown as { emitLanguage: (language: string) => void }).emitLanguage('en-US'),
  );
  const categories = page.locator('.skills-categories');
  await expect
    .poll(() => categories.evaluate((element) => element.scrollWidth - element.clientWidth))
    .toBeGreaterThan(0);
  await expect(categories).toHaveCSS('scrollbar-width', 'none');
  await categories.hover();
  await page.mouse.wheel(500, 0);
  await expect.poll(() => categories.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  const last = categories.getByRole('button', { name: 'Export', exact: true });
  await last.focus();
  await expect(last).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(last).toHaveAttribute('aria-current', 'location');
});

test('keeps the active category visible when the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 560 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  await page.evaluate(() =>
    (window as unknown as { emitLanguage: (language: string) => void }).emitLanguage('en-US'),
  );
  const content = page.locator('.page-content');
  const nav = page.locator('.skills-categories');
  await content.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const active = nav.getByRole('button', { name: 'Export', exact: true });
  await expect(active).toHaveAttribute('aria-current', 'location');
  await expect
    .poll(async () => {
      const [container, button] = await Promise.all([nav.boundingBox(), active.boundingBox()]);
      return (
        button!.x >= container!.x - 1 &&
        button!.x + button!.width <= container!.x + container!.width + 1
      );
    })
    .toBe(true);
  await expect
    .poll(() =>
      content.evaluate(
        (element) => element.scrollHeight - element.clientHeight - element.scrollTop,
      ),
    )
    .toBeLessThan(2);
  await content.evaluate((element) => {
    element.scrollTop = 0;
  });
  const first = nav.getByRole('button', { name: 'Find and import', exact: true });
  await expect(first).toHaveAttribute('aria-current', 'location');
  await expect.poll(() => nav.evaluate((element) => element.scrollLeft)).toBeLessThan(2);
});

test('clicking a category keeps it active during smooth scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 560 });
  await openSkills(page);
  await page.evaluate(() => {
    const nav = document.querySelector('.skills-categories')!;
    const changes: string[] = [];
    (window as unknown as { categoryChanges: string[] }).categoryChanges = changes;
    new MutationObserver(() => {
      const active = nav.querySelector('[aria-current]');
      if (active) changes.push(active.textContent!.trim());
    }).observe(nav, { subtree: true, attributes: true, attributeFilter: ['aria-current'] });
  });
  await page.getByRole('button', { name: '学习', exact: true }).click();
  await expect(page.getByRole('button', { name: '学习', exact: true })).toHaveAttribute(
    'aria-current',
    'location',
  );
  await page.waitForTimeout(900);
  const changes = await page.evaluate(
    () => (window as unknown as { categoryChanges: string[] }).categoryChanges,
  );
  expect(changes.every((category) => category === '学习')).toBe(true);
  for (const category of ['改编', '转谱与分谱', '创作', '教学', '导出', '找谱与导入']) {
    const tab = page.getByRole('button', { name: category, exact: true });
    await tab.click();
    await page.waitForTimeout(700);
    await expect(tab).toHaveAttribute('aria-current', 'location');
  }
});

test('agent-created skill can be edited, disabled and deleted', async ({ page }) => {
  await openSkills(page);
  await page.evaluate(async () => {
    const internals = (
      window as unknown as {
        __TAURI_INTERNALS__: { invoke: (command: string, args: unknown) => Promise<unknown> };
      }
    ).__TAURI_INTERNALS__;
    await internals.invoke('management_skills_change', {
      change: {
        action: 'create-managed',
        title: '我的技能',
        description: 'A test skill',
        body: 'Instructions',
      },
    });
    window.dispatchEvent(new Event('focus'));
  });
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  const mine = page.getByRole('dialog', { name: '我的技能' });
  await expect(mine.getByText('我的技能', { exact: true }).last()).toBeVisible();
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: '查找公开乐谱 技能描述' })
    .locator('..')
    .getByRole('button', { name: '添加' })
    .click();
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  await expect(
    page.getByRole('dialog', { name: '我的技能' }).locator('.skills-list li').first(),
  ).toContainText('我的技能');
  const toggle = page.getByRole('switch', { name: '我的技能' });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await mine.getByRole('button', { name: '我的技能 A test skill' }).click();
  const edit = page.getByRole('dialog', { name: '编辑技能' });
  await expect(edit.getByLabel('内容')).toHaveValue('Instructions');
  await edit.getByLabel('描述').fill('Updated description');
  await edit.getByRole('button', { name: '保存', exact: true }).click();
  await expect(edit).not.toBeVisible();
  await expect(page.getByText('Updated description')).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await page.getByRole('button', { name: '删除技能 我的技能' }).click();
  await page.getByRole('button', { name: '确认删除 我的技能' }).click();
  await expect(toggle).toHaveCount(0);
});

test('refreshes external skill changes without overwriting an open form', async ({ page }) => {
  await openSkills(page);
  await page
    .getByRole('button', { name: '查找公开乐谱 技能描述' })
    .locator('..')
    .getByRole('button', { name: '添加' })
    .click();
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  await page
    .getByRole('dialog', { name: '我的技能' })
    .getByRole('button', { name: '查找公开乐谱 技能描述' })
    .click();
  const form = page.getByRole('dialog', { name: '编辑技能' });
  await form.getByLabel('技能名称').fill('未保存的名称');
  await form.getByLabel('内容').fill('未保存的内容');
  await page.evaluate(async () => {
    const internals = (
      window as unknown as {
        __TAURI_INTERNALS__: { invoke: (command: string, args: unknown) => Promise<unknown> };
      }
    ).__TAURI_INTERNALS__;
    await internals.invoke('management_skills_change', {
      change: { action: 'add', name: 'import-image' },
    });
    window.dispatchEvent(new Event('focus'));
  });
  await expect(page.getByText('已添加', { exact: true })).toHaveCount(2);
  await expect(form.getByLabel('技能名称')).toHaveValue('未保存的名称');
  await expect(form.getByLabel('内容')).toHaveValue('未保存的内容');
});

test('empty my skills offers agent guidance without a custom skill form', async ({ page }) => {
  await openSkills(page);
  await expect(page.getByRole('button', { name: '自定义技能' })).toHaveCount(0);
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  const mine = page.getByRole('dialog', { name: '我的技能' });
  await expect(
    mine.getByText('Agent 会自动使用这里的技能。你也可以让 Agent 创建、修改、删除、启停技能。'),
  ).toHaveCount(0);
  await expect(mine.getByText('可以让 Agent 添加技能到此处。')).toBeVisible();
  await expect(mine.getByRole('button', { name: '自定义技能' })).toHaveCount(0);
});

test('my skills keeps its heading visible while the list scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 560 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const addButtons = page.getByRole('button', { name: '添加', exact: true });
  for (let i = 0; i < 8; i++) await addButtons.first().click();
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '我的技能' });
  const heading = dialog.getByRole('heading', { name: '我的技能' });
  const content = dialog.locator('.dialog-content');
  const box = (await dialog.boundingBox())!;
  expect(box.height).toBeLessThan(560 - 48);
  const before = await heading.boundingBox();
  await content.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  await expect.poll(() => content.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  const after = await heading.boundingBox();
  expect(Math.abs(after!.y - before!.y)).toBeLessThan(1);
  await expect(dialog.getByRole('button', { name: '关闭' })).toBeVisible();
});

test('reduced motion shows the final example immediately', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const row = page.getByRole('button', { name: '查找公开乐谱 技能描述' }).locator('..');
  await row.locator('.skills-example-button').click();
  const dialog = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
  await expect(dialog.getByRole('img', { name: '成品乐谱' })).toBeVisible();
  await expect(dialog.getByText('已创建乐谱并检查谱面。')).toBeVisible();
  await expect(dialog.locator('.skills-demo-user')).toHaveCount(2);
  await expect(dialog.locator('.skills-demo-reply')).toHaveCount(2);
  await expect(dialog.getByText(/确认是 K.1a/)).toBeVisible();
  const messages = dialog.locator('.skills-demo-messages');
  await expect
    .poll(() =>
      messages.evaluate((node) => node.scrollTop + node.clientHeight >= node.scrollHeight - 1),
    )
    .toBe(true);
  await dialog.getByRole('button', { name: '上一轮' }).click();
  await expect(dialog.locator('.skills-demo-reply')).toHaveCount(1);
  await dialog.getByRole('button', { name: '下一轮' }).click();
  await expect(dialog.locator('.skills-demo-reply')).toHaveCount(2);
});

test('removes a disabled built-in skill from the list and allows adding it again', async ({
  page,
}) => {
  await openSkills(page);
  const row = page.getByRole('button', { name: '查找公开乐谱 技能描述' }).locator('..');
  const add = row.getByRole('button', { name: '添加', exact: true });
  await add.click();

  const mySkills = page.getByRole('button', { name: '我的技能', exact: true });
  const mine = page.getByRole('dialog', { name: '我的技能' });
  await mySkills.click();
  await mine.getByRole('switch', { name: '查找公开乐谱' }).click();
  await expect(mine.getByRole('switch', { name: '查找公开乐谱' })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await mine.getByRole('button', { name: '关闭' }).click();

  const remove = row.getByRole('button', { name: '已添加, 取消添加 查找公开乐谱', exact: true });
  const added = remove.getByText('已添加');
  const action = remove.getByText('取消添加');
  await expect(added).toBeVisible();
  await expect(action).toBeHidden();
  const beforeHover = await remove.boundingBox();
  await remove.hover();
  await expect(added).toBeHidden();
  await expect(action).toBeVisible();
  await expect(action).toHaveCSS(
    'color',
    await added.evaluate((node) => getComputedStyle(node).color),
  );
  await expect(remove).toHaveCSS('border-top-width', '0px');
  await expect(remove).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  expect(await remove.boundingBox()).toEqual(beforeHover);
  await row.locator('.skills-example-button').hover();
  await expect(added).toBeVisible();
  await row.locator('.skills-example-button').focus();
  await page.keyboard.press('Tab');
  await expect(remove).toBeFocused();
  await expect(action).toBeVisible();
  await remove.click();
  await expect(add).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await mySkills.click();
  await expect(mine.getByRole('switch', { name: '查找公开乐谱' })).toHaveCount(0);
  await mine.getByRole('button', { name: '关闭' }).click();
  await add.click();
  await expect(remove).toBeVisible();
});

test('import examples show the attached file and skill name', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  for (const [title, attachment] of [
    ['import-pdf', 'input.pdf'],
    ['导入 MusicXML 文件', '校园晨曲-带歌词.musicxml'],
    ['导入 MIDI 文件', '黄昏练习-合奏.mid'],
  ] as const) {
    const row = page.getByRole('button', { name: `${title} 技能描述` }).locator('..');
    await row.locator('.skills-example-button').click();
    const demo = page.getByRole('dialog', { name: `${title}案例演示（基于真实案例简化）` });
    await expect(demo.getByText(attachment)).toBeVisible();
    await demo.getByRole('button', { name: '关闭' }).click();
  }
});

test('previews input and exported PDF pages and returns focus', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  await page.getByRole('button', { name: 'import-pdf 技能描述' }).click();
  let demo = page.getByRole('dialog', { name: /案例演示/ });
  const input = demo.getByRole('button', { name: 'input.pdf' });
  await input.click();
  let viewer = page.getByRole('dialog', { name: 'input.pdf' });
  await expect(viewer.getByRole('img')).toHaveAttribute('src', /source-pdf-1/);
  await viewer.getByRole('button', { name: '关闭' }).click();
  await expect(input).toBeFocused();
  await demo.getByRole('button', { name: '关闭' }).click();

  await page.getByRole('button', { name: 'export-pdf 技能描述' }).click();
  demo = page.getByRole('dialog', { name: /案例演示/ });
  await demo.getByRole('button', { name: '校园晨曲-第二页.pdf' }).click();
  viewer = page.getByRole('dialog', { name: '校园晨曲-第二页.pdf' });
  await expect(viewer.getByRole('img')).toHaveAttribute('src', /page-two-pdf-1/);
  await viewer.getByRole('button', { name: '关闭' }).click();
  await demo.getByRole('button', { name: '校园晨曲-完整乐谱.pdf' }).click();
  viewer = page.getByRole('dialog', { name: '校园晨曲-完整乐谱.pdf' });
  await expect(viewer.getByRole('img')).toHaveAttribute('src', /full-pdf-1/);
  const previousPage = viewer.getByRole('button', { name: '上一页' });
  const nextPage = viewer.getByRole('button', { name: '下一页' });
  await expect(previousPage).toBeDisabled();
  await expect(viewer.getByText('1 / 2', { exact: true })).toBeVisible();
  await nextPage.focus();
  await page.keyboard.press('Enter');
  await expect(viewer.getByRole('img')).toHaveAttribute('src', /full-pdf-2/);
  await expect(nextPage).toBeDisabled();
  await expect(viewer.getByText('2 / 2', { exact: true })).toBeVisible();
  await previousPage.click();
  await expect(viewer.getByRole('img')).toHaveAttribute('src', /full-pdf-1/);
  await page.setViewportSize({ width: 800, height: 600 });
  const imageBounds = await viewer.getByRole('img').boundingBox();
  const navigationBounds = await viewer.locator('.skills-pdf-navigation').boundingBox();
  expect(imageBounds).not.toBeNull();
  expect(navigationBounds).not.toBeNull();
  expect(imageBounds!.y + imageBounds!.height).toBeLessThan(navigationBounds!.y);
});

test('shows each user image in its own turn and opens it in the image viewer', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  await page.clock.install();
  await page.getByRole('button', { name: 'import-image 技能描述' }).click();
  const demo = page.getByRole('dialog', { name: /案例演示/ });
  const composerImage = demo.locator('.skills-demo-input-attachment img');
  await expect(composerImage).toHaveAttribute('src', /photo\.webp/);
  await page.clock.fastForward(2000);
  await expect(demo.locator('.skills-demo-user').first().locator('img')).toHaveAttribute(
    'src',
    /photo\.webp/,
    { timeout: 8000 },
  );
  await expect(demo.locator('.skills-demo-response img')).toHaveCount(0);
  await page.clock.fastForward(3500);
  await expect(composerImage).toHaveAttribute('src', /handwritten-input/);
  await page.clock.fastForward(2000);
  await expect(demo.locator('.skills-demo-user').nth(1).locator('img')).toHaveAttribute(
    'src',
    /handwritten-input/,
    { timeout: 10000 },
  );
  await demo.locator('.skills-demo-user').nth(1).getByRole('button').click();
  const viewer = page.getByRole('dialog', { name: '查看大图' });
  await expect(viewer.getByRole('img')).toHaveAttribute('src', /handwritten-input/);
  await viewer.getByRole('button', { name: '关闭' }).click();
  await demo.getByRole('button', { name: '重播' }).click();
  await expect(composerImage).toHaveAttribute('src', /photo\.webp/);
});

test('shows the attachment above the input while composing and replays it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  const row = page.getByRole('button', { name: '导入 MusicXML 文件 技能描述' }).locator('..');
  await row.locator('.skills-example-button').click();
  const dialog = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
  const attachment = dialog.getByText('校园晨曲-带歌词.musicxml');
  await expect(dialog.locator('.skills-demo-input-attachment')).toContainText(
    '校园晨曲-带歌词.musicxml',
    { timeout: 500 },
  );
  const input = dialog.locator('.skills-demo-input');
  const attachmentBox = await attachment.boundingBox();
  const inputBox = await input.boundingBox();
  expect(attachmentBox!.y + attachmentBox!.height).toBeLessThanOrEqual(inputBox!.y);
  await expect(dialog.locator('.skills-demo-user')).toContainText('校园晨曲-带歌词.musicxml', {
    timeout: 8000,
  });
  await expect(attachment).toHaveCount(1);
  await dialog.getByRole('button', { name: '重播' }).click();
  await expect(attachment).toBeVisible();
  await expect(dialog.locator('.skills-demo-user')).toHaveCount(0);
  await dialog.getByRole('button', { name: '跳过' }).click();
  await expect(dialog.locator('.skills-demo-user').first()).toContainText(
    '校园晨曲-带歌词.musicxml',
  );
  await expect(attachment).toHaveCount(1);
});

test('centers the conversation until a score result is ready', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  const row = page.getByRole('button', { name: '查找公开乐谱 技能描述' }).locator('..');
  await row.locator('.skills-example-button').click();
  const demo = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
  await expect(demo.locator('.skills-demo-browser')).toHaveCount(0);
  const area = (await demo.locator('.skills-demo').boundingBox())!;
  const chat = (await demo.locator('.skills-demo-chat').boundingBox())!;
  expect(chat.x + chat.width / 2).toBeCloseTo(area.x + area.width / 2, 0);
  await demo.getByRole('button', { name: '跳过' }).click();
  await expect(demo.locator('.skills-demo-browser')).toBeVisible();
  await demo.getByRole('button', { name: '重播' }).click();
  await expect(demo.locator('.skills-demo-browser')).toHaveCount(0);
});

test('shows non-score artifacts within the conversation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  for (const id of ['make-score-handout', 'export-pdf']) {
    const row = page.getByRole('button', { name: `${id} 技能描述` }).locator('..');
    await row.locator('.skills-example-button').click();
    const demo = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
    await expect(demo.locator('.skills-demo-browser')).toBeVisible();
    await expect(demo.locator('.skills-demo-artifact').first()).toBeVisible();
    if (id === 'make-score-handout') {
      await demo.locator('.skills-demo-artifact').first().click();
      const image = page.getByRole('dialog', { name: '成品乐谱' });
      await expect(image.getByRole('img')).toBeVisible();
      await image.getByRole('button', { name: '关闭' }).click();
    } else {
      await expect(demo.getByText('校园晨曲-第二页.pdf')).toBeVisible();
      await expect(demo.getByText('校园晨曲-完整乐谱.pdf')).toBeVisible();
    }
    await demo.getByRole('button', { name: '关闭' }).click();
  }
});

test('shows an existing score throughout the demonstration and replay', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  await page.getByRole('button', { name: 'read-passage 技能描述' }).click();
  const demo = page.getByRole('dialog', { name: /案例演示/ });
  const image = demo.locator('.skills-demo-browser img');
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('src', /read-passage/);
  await demo.getByRole('button', { name: '跳过' }).click();
  await expect(image).toBeVisible();
  await demo.getByRole('button', { name: '重播' }).click();
  await expect(image).toBeVisible();
});

test('shows the unmarked score before displaying the labeled harmony result', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  await page.getByRole('button', { name: 'analyze-harmony 技能描述' }).click();
  const demo = page.getByRole('dialog', { name: /案例演示/ });
  const image = demo.locator('.skills-demo-browser img');
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/input/);
  const preview = demo.locator('.skills-demo-result');
  await expect
    .poll(async () => (await image.boundingBox())!.height)
    .toBeGreaterThanOrEqual((await preview.boundingBox())!.height - 1);
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/first/, { timeout: 8000 });
  await expect(demo.locator('.skills-demo-reply')).toHaveCount(1);
  await demo.getByRole('button', { name: '跳过' }).click();
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/result/);
  await demo.getByRole('button', { name: '示例乐谱' }).first().click();
  const earlierScore = page.getByRole('dialog', { name: '成品乐谱' });
  await expect(earlierScore.getByRole('img')).toHaveAttribute(
    'src',
    /analyze-harmony\/assets\/first/,
  );
  await earlierScore.getByRole('button', { name: '关闭' }).click();
  await expect
    .poll(async () => (await image.boundingBox())!.height)
    .toBeGreaterThanOrEqual((await preview.boundingBox())!.height - 1);
  await demo.getByRole('button', { name: '重播' }).click();
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/input/);
});

test('shows the score editing effect only while a changed score is being prepared', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  await page.getByRole('button', { name: 'analyze-harmony 技能描述' }).click();
  const demo = page.getByRole('dialog', { name: /案例演示/ });
  const image = demo.locator('.skills-demo-browser img');
  const frame = demo.locator('.agent-edit-frame');
  await expect(frame).toHaveCount(0);
  await expect(frame).toBeVisible({ timeout: 8000 });
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/input/);
  const preview = demo.locator('.skills-demo-result');
  const previewBounds = (await preview.boundingBox())!;
  const frameBounds = (await frame.boundingBox())!;
  expect(frameBounds.x).toBeCloseTo(previewBounds.x, 0);
  expect(frameBounds.y).toBeCloseTo(previewBounds.y, 0);
  expect(frameBounds.width).toBeCloseTo(previewBounds.width, 0);
  expect(frameBounds.height).toBeCloseTo(previewBounds.height, 0);
  await preview.evaluate((node) => (node.scrollTop = 100));
  await expect.poll(() => preview.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  expect((await frame.boundingBox())!.y).toBeCloseTo(previewBounds.y, 0);
  await page.mouse.click(previewBounds.x + previewBounds.width / 2, previewBounds.y + 50);
  const enlarged = page.getByRole('dialog', { name: '成品乐谱' });
  await expect(enlarged).toBeVisible();
  await enlarged.getByRole('button', { name: '关闭' }).click();
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/first/, { timeout: 8000 });
  await expect(frame).toHaveCount(0);
  await demo.getByRole('button', { name: '下一轮' }).click();
  await expect(frame).toBeVisible({ timeout: 8000 });
  await demo.getByRole('button', { name: '跳过' }).click();
  await expect(frame).toHaveCount(0);
  await demo.getByRole('button', { name: '重播' }).click();
  await expect(frame).toHaveCount(0);
});

test('does not show an editing effect for text-only turns or reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  await page.getByRole('button', { name: 'read-passage 技能描述' }).click();
  const demo = page.getByRole('dialog', { name: /案例演示/ });
  await expect(demo.locator('.skills-demo-waiting')).toBeVisible({ timeout: 8000 });
  await expect(demo.locator('.agent-edit-frame')).toHaveCount(0);
  await demo.getByRole('button', { name: '关闭' }).click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'analyze-harmony 技能描述' }).click();
  await expect(demo.locator('.agent-edit-frame')).toHaveCount(0);
  await expect(demo.locator('.skills-demo-browser img')).toHaveAttribute('src', /result/);
});

test('plays each selected turn and keeps the matching score visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  await page.clock.install();
  await page.getByRole('button', { name: 'analyze-harmony 技能描述' }).click();
  const demo = page.getByRole('dialog', { name: /案例演示/ });
  const image = demo.locator('.skills-demo-browser img');
  const previous = demo.getByRole('button', { name: '上一轮' });
  const next = demo.getByRole('button', { name: '下一轮' });
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(demo.locator('.skills-demo-reply')).toHaveCount(1);
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/first/);
  await expect(demo.locator('.skills-demo-input-text')).not.toBeEmpty();
  await page.clock.fastForward(3300);
  await expect(demo.locator('.skills-demo-reply')).toHaveCount(2);
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/result/);
  await expect(next).toBeDisabled();
  await previous.click();
  await expect(demo.locator('.skills-demo-reply')).toHaveCount(0);
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/input/);
  await expect(demo.locator('.skills-demo-input-text')).not.toBeEmpty();
  await page.clock.fastForward(3300);
  await expect(demo.locator('.skills-demo-reply')).toHaveCount(1);
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/first/);
  await expect(previous).toBeDisabled();
  await page.clock.fastForward(2500);
  await expect(demo.locator('.skills-demo-reply')).toHaveCount(1);
  await next.click();
  await page.clock.fastForward(3300);
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/result/);
  await demo.getByRole('button', { name: '重播' }).click();
  await expect(demo.locator('.skills-demo-reply')).toHaveCount(0);
  await expect(image).toHaveAttribute('src', /analyze-harmony\/assets\/input/);
});

test('shows each exported file beneath the reply that produced it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  await page.getByRole('button', { name: 'export-pdf 技能描述' }).click();
  const demo = page.getByRole('dialog', { name: /案例演示/ });
  await expect(demo.getByText('校园晨曲-第二页.pdf')).toBeVisible({ timeout: 8000 });
  await expect(demo.getByText('校园晨曲-完整乐谱.pdf')).toHaveCount(0);
  await demo.getByRole('button', { name: '跳过' }).click();
  const messages = demo.locator('.skills-demo-messages');
  await expect(messages.locator('.skills-demo-artifact')).toHaveText([
    '校园晨曲-第二页.pdf',
    '校园晨曲-完整乐谱.pdf',
  ]);
  await demo.getByRole('button', { name: '重播' }).click();
  await expect(messages.locator('.skills-demo-artifact')).toHaveCount(0);
});

test('plays and replays the example', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  const row = page.getByRole('button', { name: '查找公开乐谱 技能描述' }).locator('..');
  await row.locator('.skills-example-button').click();
  const dialog = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
  await expect(dialog.getByRole('button', { name: '跳过' })).toBeVisible();
  await expect(dialog.locator('.skills-demo-input-text')).toContainText('/ossia');
  await expect(dialog.getByRole('button', { name: '发送' })).toHaveAttribute('data-state', 'ready');
  await expect(dialog.getByRole('button', { name: '发送' })).toHaveAttribute(
    'data-state',
    'loading',
    { timeout: 6000 },
  );
  await expect(dialog.locator('.skills-demo-user')).toContainText('/ossia', { timeout: 6000 });
  await expect(dialog.locator('.skills-demo-waiting')).toBeVisible();
  await expect(dialog.getByRole('button', { name: '发送' })).toHaveAttribute('data-state', 'idle');
  await expect(dialog.locator('.skills-demo-reply').first()).toBeVisible({ timeout: 8000 });
  await expect(dialog.locator('.skills-demo-user')).toHaveCount(2, { timeout: 8000 });
  await expect(dialog.locator('.skills-demo-reply')).toHaveCount(2, { timeout: 3000 });
  await expect(dialog.getByRole('img', { name: '成品乐谱' })).toBeVisible();
  await expect(dialog.locator('.skills-demo-waiting')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: '发送' })).toHaveAttribute('data-state', 'idle');
  await dialog.getByRole('button', { name: '重播' }).click();
  await expect(dialog.locator('.skills-demo-user')).toHaveCount(0);
  await expect(dialog.getByRole('img', { name: '成品乐谱' })).toHaveCount(0);
  await expect(dialog.locator('.skills-demo-score-header')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: '跳过' })).toBeVisible();
});

test('shows the score at full width and allows scrolling to the end', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const row = page.getByRole('button', { name: '查找公开乐谱 技能描述' }).locator('..');
  await row.locator('.skills-example-button').click();
  const demo = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
  const picture = demo.getByRole('img', { name: '成品乐谱' });
  await expect(picture).toBeVisible();
  const dimensions = await picture.evaluate((node: HTMLImageElement) => {
    const bounds = node.getBoundingClientRect();
    const container = node.closest('.skills-demo-result')!.getBoundingClientRect();
    return {
      width: bounds.width,
      height: bounds.height,
      naturalWidth: node.naturalWidth,
      naturalHeight: node.naturalHeight,
      containerWidth: container.width,
      containerHeight: container.height,
      imageTop: bounds.top,
      containerTop: container.top,
    };
  });
  expect(dimensions.imageTop).toBeCloseTo(dimensions.containerTop, 0);
  expect(dimensions.width).toBeCloseTo(dimensions.containerWidth, 0);
  expect(dimensions.height).toBeGreaterThan(dimensions.containerHeight);
  expect(dimensions.width / dimensions.height).toBeCloseTo(
    dimensions.naturalWidth / dimensions.naturalHeight,
    2,
  );
  const preview = demo.locator('.skills-demo-result');
  await preview.evaluate((node) => (node.scrollTop = node.scrollHeight));
  await expect.poll(() => preview.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
});

test('demo keeps the score visible and conversation scrollable', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 560 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const row = page.getByRole('button', { name: 'import-pdf 技能描述' }).locator('..');
  await row.locator('.skills-example-button').click();
  const preview = page.locator('.skills-demo-result');
  await expect(preview.getByRole('img')).toBeVisible();
  const messages = page.locator('.skills-demo-messages');
  await expect
    .poll(() => messages.evaluate((node) => node.scrollHeight > node.clientHeight))
    .toBe(true);
  await messages.evaluate((node) => {
    node.scrollTop = node.scrollHeight;
  });
  await expect.poll(() => messages.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  await expect(preview).toHaveCSS('scrollbar-width', 'none');
  await expect(messages).toHaveCSS('scrollbar-width', 'none');
});

test('opens the enlarged result across the window and focuses its heading', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const row = page.getByRole('button', { name: '查找公开乐谱 技能描述' }).locator('..');
  await row.locator('.skills-example-button').click();
  const demo = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
  await demo.getByRole('button', { name: '查看大图' }).click();
  const image = page.getByRole('dialog', { name: '成品乐谱' });
  await expect(image.getByRole('heading', { name: '成品乐谱' })).toBeFocused();
  const box = await image.boundingBox();
  expect(box!.width).toBe(1200);
  expect(box!.height).toBe(800);
  expect(box!.x).toBe(0);
  expect(box!.y).toBe(0);
  const picture = (await image.getByRole('img').boundingBox())!;
  expect(picture.x + picture.width / 2).toBeCloseTo(box!.width / 2, 0);
  expect(picture.y + picture.height / 2).toBeCloseTo(box!.height / 2, 0);
  await page.keyboard.press('Tab');
  await expect(image.getByRole('button', { name: '关闭' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(demo.getByRole('button', { name: '查看大图' })).toBeFocused();
});

test('opens and closes the result image with the dialog fallback', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const row = page.getByRole('button', { name: '查找公开乐谱 技能描述' }).locator('..');
  await row.locator('.skills-example-button').click();
  const demo = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
  await demo.getByRole('button', { name: '查看大图' }).click();
  const image = page.getByRole('dialog', { name: '成品乐谱' });
  await expect(image.getByRole('img')).toBeVisible();
  await image.getByRole('button', { name: '关闭' }).click();
  await expect(image).not.toBeVisible();
  await demo.getByRole('button', { name: '关闭' }).click();
  await expect(row.locator('.skills-example-button')).toBeFocused();
});

for (const fallback of [false, true]) {
  test(`closes the enlarged image from its mask${fallback ? ' with the dialog fallback' : ''}`, async ({
    page,
  }) => {
    if (fallback) {
      await page.addInitScript(() => {
        Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined });
      });
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openSkills(page);
    await page.getByRole('button', { name: '查找公开乐谱 技能描述' }).click();
    const demo = page.getByRole('dialog', { name: /案例演示/ });
    const open = demo.getByRole('button', { name: '查看大图' });
    await open.click();
    const enlarged = page.getByRole('dialog', { name: '成品乐谱' });
    await expect(enlarged).not.toHaveAttribute('data-tauri-drag-region');
    await enlarged.getByRole('img').click();
    await expect(enlarged).toBeVisible();
    await page.mouse.click(10, 10);
    await expect(enlarged).not.toBeVisible();
    await expect(open).toBeFocused();
    await expect(open).toHaveCSS('outline-style', 'none');
    await open.click();
    await page.mouse.click(10, 150);
    await expect(enlarged).not.toBeVisible();
  });
}

test('each built-in example opens its own result image', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const examples = page.locator('.skills-example-button');
  await expect(examples).toHaveCount(16);
  const sources = new Set<string>();
  for (const example of await examples.all()) {
    await example.click();
    const dialog = page.getByRole('dialog', { name: /案例演示（基于真实案例简化）/ });
    const result = dialog.getByRole('img', { name: '成品乐谱' }).first();
    if (await result.count()) {
      await expect
        .poll(() => result.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
      sources.add((await result.getAttribute('src')) ?? '');
    } else {
      await expect(dialog.locator('.skills-demo-artifact').first()).toBeVisible();
    }
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
  }
  expect(sources.size).toBeGreaterThan(0);
});

test('renders the minimum desktop size in both themes and languages', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 560 });
  await page.emulateMedia({ colorScheme: 'light' });
  await openSkills(page);
  await expect(page.getByRole('button', { name: '自定义技能' })).toHaveCount(0);
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() =>
    (window as unknown as { emitLanguage: (language: string) => void }).emitLanguage('en-US'),
  );
  await expect(page.getByRole('button', { name: 'Custom skill' })).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const row = page
    .getByRole('button', { name: 'Find publicly available scores Skill description' })
    .locator('..');
  await row.locator('.skills-example-button').click();
  const demo = page.getByRole('dialog', {
    name: /Example demonstration \(simplified from a real case\)/,
  });
  await expect(demo.getByRole('img', { name: 'Score result' })).toBeVisible();
  const box = await demo.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(860);
  expect(box!.height).toBeLessThanOrEqual(560);
});
