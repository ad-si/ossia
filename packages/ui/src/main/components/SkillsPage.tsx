import { invoke } from '@tauri-apps/api/core';
import { Check, Library, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { ToastKind } from '../../components/Toast.tsx';
import { Input } from '../../components/ui/input.tsx';
import { Textarea } from '../../components/ui/textarea.tsx';
import { describe } from '../../errors.ts';
import type {
  BuiltinSkillExample,
  CustomSkill,
  SkillCategory,
  SkillsChange,
  SkillsSnapshot,
} from '../../generated/protocol.ts';
import { useI18n } from '../../i18n.tsx';
import { builtinBody, skillBody } from '../utils/builtinSkills.ts';
import { cancelDialog, closeDialog, openDialog } from '../utils/dialog.ts';
import { MySkillsDialog } from './MySkillsDialog.tsx';
import { SkillsExampleDialog } from './SkillsExampleDialog.tsx';

type Category = SkillCategory;
type Example = BuiltinSkillExample & { category: Category };
const categoryKeys = {
  create: 'skillsCreate',
  learn: 'skillsLearn',
  arrange: 'skillsArrange',
  convert: 'skillsConvert',
  compose: 'skillsCompose',
} as const;

export function SkillsPage({
  native,
  notify,
}: {
  native: boolean;
  notify: (message: string, kind?: ToastKind) => void;
}) {
  const { t, language } = useI18n();
  const [snapshot, setSnapshot] = useState<SkillsSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const requestVersion = useRef(0);
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [content, setContent] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [example, setExample] = useState<Example | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editingBuiltin, setEditingBuiltin] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [formExample, setFormExample] = useState<Example | null>(null);
  const [editingDefaultTitle, setEditingDefaultTitle] = useState<string | null>(null);
  const [editingTranslation, setEditingTranslation] = useState<{
    displayedBody: string;
    originalBody: string;
    displayedDescription: string;
    originalDescription: string;
  } | null>(null);
  const [activeCategory, setActiveCategory] = useState<Category>('create');
  const form = useRef<HTMLDialogElement>(null);
  const detailInvoker = useRef<HTMLElement | null>(null);
  const formInput = useRef<HTMLInputElement>(null);
  const formHeading = useRef<HTMLHeadingElement>(null);
  const mySkills = useRef<HTMLDialogElement>(null);
  const mySkillsButton = useRef<HTMLButtonElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);
  const categories = useRef<HTMLElement>(null);
  const scrollTarget = useRef<Category | null>(null);
  const scrollTimer = useRef<number | undefined>(undefined);
  const groups = useRef<Partial<Record<Category, HTMLElement | null>>>({});

  async function load() {
    if (!native || busyRef.current) return;
    const version = ++requestVersion.current;
    try {
      const next = await invoke<SkillsSnapshot>('management_skills_state');
      if (version !== requestVersion.current) return;
      setSnapshot((previous) =>
        JSON.stringify(previous) === JSON.stringify(next) ? previous : next,
      );
      setLoadError('');
    } catch (error) {
      if (version === requestVersion.current) setLoadError(describe(error));
    }
  }
  useEffect(() => {
    void load();
    const refresh = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 5000);
    return () => {
      requestVersion.current++;
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, [native]);
  const cases = useMemo(
    () =>
      (snapshot?.groups ?? []).flatMap((group) =>
        group.skills.map((skill) => ({ ...skill, category: group.category })),
      ),
    [snapshot?.groups],
  );
  useEffect(() => {
    if (!viewing || !formExample) return;
    setTitle(formExample.title[language]);
    setDescription(formExample.description[language]);
    setContent(builtinBody(formExample.id, language));
  }, [viewing, formExample, language]);
  const visibleCategories = (snapshot?.groups ?? [])
    .filter((group) => group.skills.length > 0)
    .map((group) => group.category);
  useEffect(() => {
    const nav = categories.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!nav || !active) return;
    const reveal = () => {
      const bounds = nav.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      const offset =
        item.left < bounds.left ? item.left - bounds.left : Math.max(0, item.right - bounds.right);
      if (offset) nav.scrollLeft += offset;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(nav);
    observer.observe(active);
    return () => observer.disconnect();
  }, [activeCategory, language, snapshot]);
  useEffect(() => {
    const container = Object.values(groups.current).find(Boolean)?.closest('.page-content');
    if (!container || visibleCategories.length === 0) return;
    const update = () => {
      if (scrollTarget.current) {
        window.clearTimeout(scrollTimer.current);
        scrollTimer.current = window.setTimeout(() => {
          scrollTarget.current = null;
        }, 150);
        return;
      }
      if (
        container.scrollHeight > container.clientHeight + 2 &&
        container.scrollHeight - container.scrollTop - container.clientHeight < 2
      ) {
        const last = visibleCategories[visibleCategories.length - 1];
        if (last) setActiveCategory(last);
        return;
      }
      const top = container.getBoundingClientRect().top;
      let current = visibleCategories[0];
      for (const category of visibleCategories) {
        const node = groups.current[category];
        if (
          node &&
          node.getBoundingClientRect().top <=
            top + parseFloat(getComputedStyle(node).scrollMarginTop) + 2
        )
          current = category;
      }
      if (current) setActiveCategory(current);
    };
    const interrupt = () => {
      scrollTarget.current = null;
      window.clearTimeout(scrollTimer.current);
    };
    update();
    container.addEventListener('wheel', interrupt, { passive: true });
    container.addEventListener('touchstart', interrupt, { passive: true });
    container.addEventListener('keydown', interrupt);
    container.addEventListener('scroll', update, { passive: true });
    return () => {
      container.removeEventListener('scroll', update);
      container.removeEventListener('wheel', interrupt);
      container.removeEventListener('touchstart', interrupt);
      container.removeEventListener('keydown', interrupt);
      window.clearTimeout(scrollTimer.current);
    };
  }, [snapshot]);

  useEffect(() => {
    if (!deleting) return;
    const timer = window.setTimeout(() => setDeleting(null), 3000);
    return () => window.clearTimeout(timer);
  }, [deleting]);

  async function remove(name: string, builtin: boolean) {
    if (deleting !== name) {
      setDeleting(name);
      return;
    }
    setDeleting(null);
    await change({ action: builtin ? 'remove' : 'delete', name });
  }

  async function change(change: SkillsChange, formAction = false) {
    if (busyRef.current || !native) return false;
    busyRef.current = true;
    requestVersion.current++;
    setBusy(true);
    try {
      setSnapshot(await invoke<SkillsSnapshot>('management_skills_change', { change }));
      return true;
    } catch (error) {
      const raw = describe(error);
      const messages: Record<string, string> = {
        'Skill title must not be empty': t('skillsTitleRequired'),
        'Skill name must contain lowercase letters, numbers, and single hyphens':
          t('skillsNameInvalid'),
        'Skill description must contain 1–1024 characters': t('skillsDescriptionInvalid'),
        'SKILL.md requires YAML frontmatter': t('skillsFrontmatterMissing'),
        'SKILL.md requires frontmatter and instructions': t('skillsInstructionsMissing'),
        'A skill with this name already exists': t('skillsNameConflict'),
        'Skill directory is not managed by Ossia': t('skillsUnmanaged'),
      };
      const message = raw.startsWith('Invalid skill frontmatter:')
        ? `${t('skillsFrontmatterInvalid')} ${raw.slice('Invalid skill frontmatter:'.length).trim()}`
        : (messages[raw] ?? raw);
      if (formAction) setFormError(message);
      else notify(message, 'error');
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function editSkill(
    skill: CustomSkill,
    builtin: boolean,
    label: string,
    invoker: HTMLButtonElement,
  ) {
    setEditing(skill.name);
    setEditingBuiltin(builtin);
    setViewing(false);
    setFormExample(null);
    setEditingDefaultTitle(builtin && !skill.title ? label : null);
    setTitle(label);
    const originalBody = skillBody(skill.content);
    const useTranslation =
      builtin && language === 'zh-CN' && originalBody === builtinBody(skill.name, 'en-US');
    const displayedBody = useTranslation ? builtinBody(skill.name, language) : originalBody;
    const displayedDescription =
      builtin && skill.description === skill.defaultDescription
        ? (cases.find((item) => item.id === skill.name)?.description[language] ?? skill.description)
        : skill.description;
    setEditingTranslation({
      displayedBody,
      originalBody,
      displayedDescription,
      originalDescription: skill.description,
    });
    setDescription(displayedDescription);
    setContent(displayedBody);
    setFormError('');
    if (form.current) {
      openDialog(form.current, invoker);
      formInput.current?.focus();
    }
  }

  return (
    <section className="page-section skills-page">
      <div className="page-intro">
        <h1>{t('skills')}</h1>
        <p>{t('skillsDescription')}</p>
      </div>
      <div className="skills-toolbar" ref={toolbar}>
        <nav ref={categories} className="skills-categories" aria-label={t('skills')}>
          {visibleCategories.map((category) => (
            <button
              key={category}
              type="button"
              aria-current={activeCategory === category ? 'location' : undefined}
              onClick={() => {
                setActiveCategory(category);
                scrollTarget.current = category;
                window.clearTimeout(scrollTimer.current);
                scrollTimer.current = window.setTimeout(() => {
                  scrollTarget.current = null;
                }, 1000);
                groups.current[category]?.scrollIntoView({
                  behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
                    ? 'auto'
                    : 'smooth',
                  block: 'start',
                });
              }}
            >
              {t(categoryKeys[category])}
            </button>
          ))}
        </nav>
        <div className="skills-toolbar-actions">
          <button
            type="button"
            ref={mySkillsButton}
            disabled={!snapshot || busy}
            onClick={(event) => {
              void load();
              if (mySkills.current) openDialog(mySkills.current, event.currentTarget);
            }}
          >
            <Library aria-hidden="true" />
            {t('skillsMine')}
          </button>
        </div>
      </div>
      {loadError && (
        <div role="alert">
          <p>{loadError}</p>
          <button type="button" onClick={() => void load()}>
            {t('retry')}
          </button>
        </div>
      )}
      {!snapshot && !loadError && <p role="status">{t('skillsLoading')}</p>}
      {snapshot && (
        <>
          {visibleCategories.map((category) => (
            <section
              className="skills-group"
              key={category}
              ref={(node) => {
                groups.current[category] = node;
              }}
            >
              <h2>{t(categoryKeys[category])}</h2>
              <ul className="skills-list">
                {cases
                  .filter((item) => item.category === category)
                  .map((item) => {
                    const added = snapshot.added.includes(item.id);
                    const title = snapshot.builtin.find((skill) => skill.name === item.id)?.title;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="skills-example-button"
                          onClick={(event) => {
                            setEditing(null);
                            setEditingBuiltin(false);
                            setEditingTranslation(null);
                            setViewing(true);
                            setFormExample(item);
                            setTitle(item.title[language]);
                            setDescription(item.description[language]);
                            setContent(builtinBody(item.id, language));
                            setFormError('');
                            if (form.current) {
                              detailInvoker.current = event.currentTarget;
                              openDialog(form.current, event.currentTarget);
                              formHeading.current?.focus();
                            }
                          }}
                        >
                          <strong>{title ?? item.title[language]}</strong>
                          <span>{item.description[language]}</span>
                        </button>
                        {added ? (
                          <span className="skills-added">
                            <Check aria-hidden="true" />
                            {t('skillsAdded')}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="skills-add"
                            disabled={busy}
                            onClick={async () => {
                              if (await change({ action: 'add', name: item.id }))
                                notify(t('skillsAddedToast'), 'success');
                            }}
                          >
                            {t('skillsAdd')}
                          </button>
                        )}
                      </li>
                    );
                  })}
              </ul>
            </section>
          ))}
        </>
      )}
      <MySkillsDialog
        dialogRef={mySkills}
        snapshot={snapshot}
        cases={cases}
        busy={busy}
        deleting={deleting}
        onEdit={editSkill}
        onToggle={(name, enabled) => void change({ action: 'set-enabled', name, enabled })}
        onRemove={(name, builtin) => void remove(name, builtin)}
      />
      <dialog
        ref={form}
        className="service-dialog skills-form-dialog"
        aria-labelledby="skills-form-title"
        onCancel={cancelDialog}
      >
        <div className="dialog-heading">
          <h2 id="skills-form-title" ref={formHeading} tabIndex={-1}>
            {t(viewing ? 'skillsDetail' : 'skillsEdit')}
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label={t('close')}
            onClick={() => form.current && void closeDialog(form.current)}
          >
            <X />
          </button>
        </div>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (viewing || !editing) return;
            if (
              await change(
                {
                  action: 'update-managed',
                  name: editing,
                  title:
                    editingBuiltin && title.trim() === editingDefaultTitle ? null : title.trim(),
                  description:
                    editingTranslation && description === editingTranslation.displayedDescription
                      ? editingTranslation.originalDescription
                      : description.trim(),
                  body:
                    editingTranslation && content === editingTranslation.displayedBody
                      ? editingTranslation.originalBody
                      : content,
                },
                true,
              )
            ) {
              setTitle('');
              setDescription('');
              setContent('');
              if (form.current) await closeDialog(form.current);
            }
          }}
        >
          <div
            className={`dialog-content skills-form-fields${viewing ? '' : ' skills-content-with-hint'}`}
          >
            {!viewing && (
              <p className="page-description skills-agent-hint">{t('skillsEditAgentHint')}</p>
            )}
            <label htmlFor="skill-title">{t('skillsTitle')}</label>
            <Input
              ref={formInput}
              id="skill-title"
              name="title"
              value={title}
              readOnly={viewing}
              placeholder={t('skillsTitlePlaceholder')}
              onChange={(event) => setTitle(event.target.value)}
              autoFocus={!viewing}
              required
            />
            <label htmlFor="skill-description">{t('skillsDescriptionLabel')}</label>
            <Input
              id="skill-description"
              name="description"
              value={description}
              readOnly={viewing}
              placeholder={t('skillsDescriptionPlaceholder')}
              onChange={(event) => setDescription(event.target.value)}
              required
            />
            <label htmlFor="skill-content">{t('skillsInput')}</label>
            <Textarea
              id="skill-content"
              name="content"
              value={content}
              readOnly={viewing}
              placeholder={t('skillsContentPlaceholder')}
              onChange={(event) => setContent(event.target.value)}
              required
            />
            {formError && (
              <p role="alert" className="skills-error">
                {formError}
              </p>
            )}
          </div>
          <footer className="dialog-footer action-row">
            {formExample && (
              <button
                type="button"
                className="skills-demo-open"
                onClick={async () => {
                  if (form.current) await closeDialog(form.current);
                  setExample(formExample);
                }}
              >
                {t('skillsDemo')}
              </button>
            )}
            {!viewing && (
              <button type="submit" disabled={busy}>
                {t('skillsSave')}
              </button>
            )}
          </footer>
        </form>
      </dialog>
      {example && (
        <SkillsExampleDialog
          example={example}
          invoker={detailInvoker.current}
          onClose={() => {
            setExample(null);
            if (form.current) {
              openDialog(form.current, detailInvoker.current ?? undefined);
              formHeading.current?.focus();
            }
          }}
        />
      )}
    </section>
  );
}
