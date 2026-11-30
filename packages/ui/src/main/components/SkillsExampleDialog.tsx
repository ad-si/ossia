import {
  ArrowUp,
  ChevronDown,
  CircleHelp,
  Compass,
  Download,
  Eraser,
  History,
  LoaderCircle,
  Maximize2,
  Pencil,
  Play,
  Plus,
  QrCode,
  ScrollText,
  Search,
  Settings,
  SquareDashedMousePointer,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import type { BuiltinSkillExample, SkillCategory } from '../../generated/protocol.ts';
import { useI18n } from '../../i18n.tsx';
import { cancelDialog, closeDialog, openDialog } from '../utils/dialog.ts';

type Example = BuiltinSkillExample & { category: SkillCategory };
const imageFiles = import.meta.glob<string>(
  '../../../../ossia-backend/resources/skills/*/result.webp',
  { eager: true, query: '?url', import: 'default' },
);

export function SkillsExampleDialog({
  example,
  invoker,
  onClose,
}: {
  example: Example;
  invoker: HTMLElement | null;
  onClose: () => void;
}) {
  const { t, language } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const [elapsed, setElapsed] = useState(0);
  const [run, setRun] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const prompt = `/ossia ${example.prompt[language]}`;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const typingDuration = Math.min(4000, Math.max(1200, prompt.length * 45));
  const completeAt = typingDuration + 2000;
  const progress = reduced || skipped ? completeAt : elapsed;
  const sending = progress >= typingDuration && progress < typingDuration + 600;
  const sent = progress >= typingDuration + 600;
  const finished = progress >= completeAt;
  const visibleText = prompt.slice(
    0,
    Math.floor(Math.min(1, progress / typingDuration) * prompt.length),
  );
  const image = imageFiles[`../../../../ossia-backend/resources/skills/${example.id}/result.webp`];

  useEffect(() => {
    if (dialog.current) openDialog(dialog.current, invoker ?? undefined);
  }, [invoker]);
  useEffect(() => {
    if (reduced || skipped) return;
    const start = performance.now();
    setElapsed(0);
    const timer = window.setInterval(() => {
      const next = performance.now() - start;
      setElapsed(next);
      if (next >= completeAt) window.clearInterval(timer);
    }, 40);
    return () => window.clearInterval(timer);
  }, [run, reduced, completeAt, skipped]);

  return (
    <dialog
      ref={dialog}
      className="service-dialog skills-example-dialog"
      aria-labelledby="skills-example-title"
      onCancel={cancelDialog}
      onClose={onClose}
    >
      <div className="skills-demo-titlebar">
        <span className="skills-demo-controls" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <h2 id="skills-example-title" tabIndex={-1} autoFocus>
          {t('skillsExampleTitle')}
        </h2>
        <button
          type="button"
          className="icon-button skills-demo-close"
          aria-label={t('close')}
          onClick={() => dialog.current && void closeDialog(dialog.current)}
        >
          <X />
        </button>
      </div>
      <div className="skills-demo">
        <div className="skills-demo-chat">
          <div className="skills-demo-messages" aria-live="off">
            {sent && <p className="skills-demo-user">{prompt}</p>}
            {sent && !finished && (
              <div className="skills-demo-waiting" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>
            )}
            {finished && <p className="skills-demo-reply">{example.reply[language]}</p>}
          </div>
          <div className="skills-demo-input">
            <span className="skills-demo-input-text">{sent ? '' : visibleText}</span>
            <div className="skills-demo-input-toolbar">
              <Plus aria-hidden="true" />
              <button
                type="button"
                tabIndex={-1}
                aria-label={t('skillsSend')}
                data-state={sending ? 'loading' : !sent && visibleText ? 'ready' : 'idle'}
                disabled
              >
                {sending ? <LoaderCircle aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>
        <div className="skills-demo-browser">
          {finished && (
            <div className="skills-demo-score-header" aria-hidden="true">
              <div className="skills-demo-score-title">
                <ScrollText />
                <span>{language === 'zh-CN' ? '乐谱' : 'Score'}</span>
                <ChevronDown />
              </div>
              <div className="skills-demo-score-tools">
                <Play fill="currentColor" />
                <SquareDashedMousePointer />
                <Pencil />
                <Eraser />
                <Maximize2 />
              </div>
              <div className="skills-demo-score-actions">
                <History />
                <span>{language === 'zh-CN' ? '版本 1' : 'Version 1'}</span>
                <ChevronDown />
                <Download />
                <QrCode />
                <Settings />
                <CircleHelp />
              </div>
            </div>
          )}
          <div className="skills-demo-result">
            {finished ? (
              <img src={image} alt={t('skillsResult')} />
            ) : (
              <div className="skills-demo-browser-empty" aria-hidden="true">
                <Compass className="skills-demo-browser-compass" />
                <div className="skills-demo-address">
                  <Search />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <footer className="dialog-footer action-row">
        <button
          type="button"
          onClick={() => {
            setSkipped(false);
            setRun((n) => n + 1);
          }}
        >
          {t('skillsReplay')}
        </button>
        {!finished && (
          <button type="button" onClick={() => setSkipped(true)}>
            {t('skillsSkip')}
          </button>
        )}
      </footer>
    </dialog>
  );
}
