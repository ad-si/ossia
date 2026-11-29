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
    const groups = [
      { category: 'create', skills: ['create-score', 'import-image', 'import-pdf'] },
      { category: 'learn', skills: ['analyze-key-transpose', 'analyze-harmony'] },
      { category: 'arrange', skills: ['arrange-four-hands', 'arrange-guitar'] },
      { category: 'convert', skills: ['arrange-jianpu'] },
      { category: 'compose', skills: ['compose-melody', 'compose-piano'] },
    ].map((group) => ({
      category: group.category,
      skills: group.skills.map((id) => ({
        id,
        title: { 'zh-CN': id === 'create-score' ? '创建乐谱' : id, 'en-US': id },
        description: { 'zh-CN': '技能描述', 'en-US': 'Skill description' },
        prompt: {
          'zh-CN': id === 'create-score' ? '创建乐谱：《羊儿可以安静地吃草》，BWV 208。' : id,
          'en-US': id,
        },
        reply: { 'zh-CN': '已创建乐谱并检查谱面。', 'en-US': 'Score created.' },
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
    '创作',
    '转换',
    '改编',
    '学习',
    '创建',
  ]);
  await expect(page.locator('.skills-example-button').first()).toContainText('compose-piano');
});

test('built-in details follow the interface language and start without highlighting close', async ({
  page,
}) => {
  await openSkills(page);
  await page.getByRole('button', { name: '创建乐谱 技能描述' }).click();
  const details = page.getByRole('dialog', { name: '技能详情' });
  await expect(details.getByRole('heading', { name: '技能详情' })).toBeFocused();
  await expect(details.getByRole('button', { name: '关闭' })).toHaveCSS(
    'background-color',
    'rgba(0, 0, 0, 0)',
  );
  await expect(details.getByLabel('内容')).toHaveValue(/根据指定作品或提供的资料创建乐谱/);
  await page.evaluate(() =>
    (window as unknown as { emitLanguage: (language: string) => void }).emitLanguage('en-US'),
  );
  await expect(
    page.getByRole('dialog', { name: 'Skill details' }).getByLabel('Content'),
  ).toHaveValue(/Create a score from a named work/);
});

test('editing an unchanged built-in translation preserves the installed instructions', async ({
  page,
}) => {
  await openSkills(page);
  await page
    .getByRole('button', { name: '创建乐谱 技能描述' })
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
  await mine.getByRole('button', { name: '创建乐谱 技能描述' }).click();
  const editor = page.getByRole('dialog', { name: '编辑技能' });
  await expect(editor.getByLabel('内容')).toHaveValue(/根据指定作品或提供的资料创建乐谱/);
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
  const prompt = page.getByRole('button', { name: '创建乐谱 技能描述' });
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
  await expect(page.getByRole('button', { name: '创作', exact: true })).toHaveAttribute(
    'aria-current',
    'location',
  );
  await prompt.click();
  const details = page.getByRole('dialog', { name: '技能详情' });
  await expect(details.getByLabel('技能名称')).toHaveAttribute('readonly');
  await expect(details.getByLabel('内容')).toHaveValue(/\S/);
  await expect(details.getByRole('button', { name: '保存', exact: true })).toHaveCount(0);
  const close = details.getByRole('button', { name: '关闭' });
  await page.keyboard.press('Tab');
  await close.focus();
  await expect(close).toBeFocused();
  await expect(close).toHaveCSS('outline-style', 'none');
  await details.getByRole('button', { name: '案例演示' }).click();
  const dialog = page.getByRole('dialog', { name: '案例演示（基于真实案例简化）' });
  await expect(dialog).toBeVisible();
  await expect(page.locator('.skills-form-dialog')).not.toHaveAttribute('open', '');
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await expect(dialog.locator('.skills-demo-browser-empty')).toBeVisible();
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
  const replyBox = await dialog.locator('.skills-demo-reply').boundingBox();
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
  await expect(details.getByRole('heading', { name: '技能详情' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(details).not.toBeVisible();
  await expect(prompt).toBeFocused();
  await prompt.locator('..').getByRole('button', { name: '添加' }).click();
  await expect(prompt.locator('..').getByText('已添加')).toBeVisible();
  await expect(page.getByText('已添加至我的技能。')).toBeVisible();
  await expect(prompt.locator('..').getByRole('button', { name: '撤回' })).toHaveCount(0);
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  const mine = page.getByRole('dialog', { name: '我的技能' });
  await expect(mine.getByText('可以让 Agent 创建、修改、删除、启停技能。')).toBeVisible();
  await expect(mine.getByText('创建乐谱', { exact: true })).toBeVisible();
  await expect(mine.getByText('技能描述')).toBeVisible();
  const builtinToggle = mine.getByRole('switch', { name: '创建乐谱' });
  await expect(mine.getByRole('button', { name: '删除技能 创建乐谱' })).toHaveCSS(
    'border-top-width',
    '0px',
  );
  await builtinToggle.click();
  await expect(builtinToggle).toHaveAttribute('aria-checked', 'false');
  await mine.getByRole('button', { name: '创建乐谱 技能描述' }).click();
  const editBuiltin = page.getByRole('dialog', { name: '编辑技能' });
  await expect(editBuiltin.getByText('可以让 Agent 替你总结、修改、优化技能。')).toBeVisible();
  await expect(editBuiltin.getByLabel('技能名称')).toHaveValue('创建乐谱');
  await expect(editBuiltin.getByLabel('内容')).toHaveValue('Built-in instructions');
  await expect(editBuiltin.getByRole('button', { name: '案例演示' })).toHaveCount(0);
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
  await expect(mine.getByText('可以让 Agent 创建、修改、删除、启停技能。')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(prompt.locator('..').getByRole('button', { name: '添加' })).toBeVisible();
});

test('category navigation and actions stick while headings scroll', async ({ page }) => {
  await page.setViewportSize({ width: 860, height: 560 });
  await openSkills(page);
  const container = page.locator('.page-content');
  const toolbar = page.locator('.skills-toolbar');
  const heading = page.getByRole('heading', { name: '创建', exact: true });
  const navButton = page.getByRole('button', { name: '创建', exact: true });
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
  const last = categories.getByRole('button', { name: 'Compose' });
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
  const active = nav.getByRole('button', { name: 'Compose' });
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
  const first = nav.getByRole('button', { name: 'Create', exact: true });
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
  for (const category of ['改编', '转换', '创作', '创建']) {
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
    .getByRole('button', { name: '创建乐谱 技能描述' })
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
    .getByRole('button', { name: '创建乐谱 技能描述' })
    .locator('..')
    .getByRole('button', { name: '添加' })
    .click();
  await page.getByRole('button', { name: '我的技能', exact: true }).click();
  await page
    .getByRole('dialog', { name: '我的技能' })
    .getByRole('button', { name: '创建乐谱 技能描述' })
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
  await expect(mine.getByText('可以让 Agent 创建、修改、删除、启停技能。')).toHaveCount(0);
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
  await page.getByRole('button', { name: '创建乐谱 技能描述' }).click();
  await page
    .getByRole('dialog', { name: '技能详情' })
    .getByRole('button', { name: '案例演示' })
    .click();
  const dialog = page.getByRole('dialog', { name: '案例演示（基于真实案例简化）' });
  await expect(dialog.getByRole('img', { name: '成品乐谱' })).toBeVisible();
  await expect(dialog.getByText('已创建乐谱并检查谱面。')).toBeVisible();
  const messages = dialog.locator('.skills-demo-messages');
  await expect
    .poll(() => messages.evaluate((node) => node.scrollHeight <= node.clientHeight))
    .toBe(true);
});

test('plays and replays the example', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openSkills(page);
  await page.getByRole('button', { name: '创建乐谱 技能描述' }).click();
  await page
    .getByRole('dialog', { name: '技能详情' })
    .getByRole('button', { name: '案例演示' })
    .click();
  const dialog = page.getByRole('dialog', { name: '案例演示（基于真实案例简化）' });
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
  await expect(dialog.getByRole('img', { name: '成品乐谱' })).toBeVisible({ timeout: 8000 });
  await expect(dialog.locator('.skills-demo-waiting')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: '发送' })).toHaveAttribute('data-state', 'idle');
  await expect(dialog.locator('.skills-demo-score-header')).toBeVisible();
  await dialog.getByRole('button', { name: '重播' }).click();
  await expect(dialog.getByRole('img', { name: '成品乐谱' })).toHaveCount(0);
  await expect(dialog.locator('.skills-demo-score-header')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: '跳过' })).toBeVisible();
});

test('switches between details and example with the dialog fallback', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { value: undefined });
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const skill = page.getByRole('button', { name: '创建乐谱 技能描述' });
  await skill.click();
  const details = page.getByRole('dialog', { name: '技能详情' });
  await details.getByRole('button', { name: '案例演示' }).click();
  const demo = page.getByRole('dialog', { name: '案例演示（基于真实案例简化）' });
  await expect(demo).toBeVisible();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await demo.getByRole('button', { name: '关闭' }).click();
  await expect(details).toBeVisible();
  await page.waitForTimeout(50);
  await expect(details.getByRole('heading', { name: '技能详情' })).toBeFocused();
  await details.getByRole('button', { name: '案例演示' }).focus();
  await expect(details.getByRole('button', { name: '案例演示' })).toHaveCSS(
    'outline-style',
    'none',
  );
  await details.getByRole('button', { name: '关闭' }).click();
  await expect(skill).toBeFocused();
});

test('each built-in example opens its own result image', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSkills(page);
  const examples = page.locator('.skills-example-button');
  await expect(examples).toHaveCount(10);
  const sources = new Set<string>();
  for (let index = 0; index < 10; index++) {
    await examples.nth(index).click();
    await expect(page.getByRole('dialog', { name: '技能详情' }).getByLabel('内容')).toHaveValue(
      /[\u4e00-\u9fff]/,
    );
    await page
      .getByRole('dialog', { name: '技能详情' })
      .getByRole('button', { name: '案例演示' })
      .click();
    const dialog = page.getByRole('dialog', { name: '案例演示（基于真实案例简化）' });
    const result = dialog.getByRole('img', { name: '成品乐谱' });
    await expect
      .poll(() => result.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    sources.add((await result.getAttribute('src')) ?? '');
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: '技能详情' })).not.toBeVisible();
  }
  expect(sources.size).toBe(10);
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
  await page.getByRole('button', { name: 'create-score Skill description' }).click();
  await page
    .getByRole('dialog', { name: 'Skill details' })
    .getByRole('button', { name: 'Example demonstration' })
    .click();
  const demo = page.getByRole('dialog', {
    name: 'Example demonstration (simplified from a real case)',
  });
  await expect(demo.getByRole('img', { name: 'Score result' })).toBeVisible();
  const header = demo.locator('.skills-demo-score-header');
  const toolbar = demo.locator('.skills-demo-score-tools');
  const headerBox = await header.boundingBox();
  const toolbarBox = await toolbar.boundingBox();
  expect(toolbarBox!.x + toolbarBox!.width / 2).toBeCloseTo(headerBox!.x + headerBox!.width / 2, 0);
  const actionsBox = await demo.locator('.skills-demo-score-actions').boundingBox();
  const titleBox = await demo.locator('.skills-demo-score-title').boundingBox();
  expect(titleBox!.x + titleBox!.width).toBeLessThanOrEqual(toolbarBox!.x);
  expect(toolbarBox!.x + toolbarBox!.width).toBeLessThanOrEqual(actionsBox!.x);
  const box = await demo.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(860);
  expect(box!.height).toBeLessThanOrEqual(560);
});
