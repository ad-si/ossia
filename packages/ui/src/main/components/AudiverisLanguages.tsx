import { invoke } from '@tauri-apps/api/core';
import { useEffect, useRef, useState } from 'react';

import type { ToastKind } from '../../components/Toast.tsx';
import { describe } from '../../errors.ts';
import type { AudiverisLanguage, AudiverisLanguageStatus } from '../../generated/protocol.ts';
import { useI18n } from '../../i18n.tsx';

export function AudiverisLanguages({
  disabled,
  notify,
}: {
  disabled: boolean;
  notify: (message: string, kind?: ToastKind) => void;
}) {
  const { t } = useI18n();
  const [languages, setLanguages] = useState<AudiverisLanguageStatus[]>([]);
  const [pending, setPending] = useState<AudiverisLanguage | null>(null);
  const lastErrors = useRef<Partial<Record<AudiverisLanguage, string | null>>>({});
  const lastStatusError = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = () =>
      void invoke<AudiverisLanguageStatus[]>('management_audiveris_languages_status')
        .then((value) => {
          if (active) {
            setLanguages(value);
            lastStatusError.current = null;
          }
        })
        .catch((error) => {
          if (active) {
            const message = describe(error);
            if (message !== lastStatusError.current) notify(message, 'error');
            lastStatusError.current = message;
          }
        });
    refresh();
    const timer = window.setInterval(refresh, 500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [notify]);

  useEffect(() => {
    const errors: string[] = [];
    for (const language of languages) {
      if (language.error && language.error !== lastErrors.current[language.language]) {
        const label =
          language.language === 'eng' ? t('omrLanguageEnglish') : t('omrLanguageChinese');
        errors.push(`${label}：${language.error}`);
      }
      lastErrors.current[language.language] = language.error;
    }
    if (errors.length) notify(errors.join('；'), 'error');
  }, [languages, notify, t]);

  async function toggle(language: AudiverisLanguageStatus) {
    setPending(language.language);
    try {
      await invoke('management_audiveris_language_set_enabled', {
        language: language.language,
        enabled: !language.enabled,
      });
      setLanguages(
        await invoke<AudiverisLanguageStatus[]>('management_audiveris_languages_status'),
      );
    } catch (error) {
      notify(describe(error), 'error');
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      {languages.map((language) => {
        const label =
          language.language === 'eng' ? t('omrLanguageEnglish') : t('omrLanguageChinese');
        const note =
          language.language === 'eng'
            ? t(
                language.installed
                  ? language.enabled
                    ? 'omrLanguageEnglishInstalledDescription'
                    : 'omrLanguageEnglishInstalledDisabledDescription'
                  : 'omrLanguageEnglishDescription',
              )
            : t(
                language.installed
                  ? language.enabled
                    ? 'omrLanguageChineseInstalledDescription'
                    : 'omrLanguageChineseInstalledDisabledDescription'
                  : 'omrLanguageChineseDescription',
              );
        const id = `audiveris-language-${language.language}`;
        return (
          <div className="settings-row" key={language.language}>
            <div className="setting-copy">
              <span className="setting-label" id={id}>
                {label}
              </span>
              <span className="setting-note" id={`${id}-description`}>
                {note}
              </span>
            </div>
            <div className="omr-install-control">
              {language.downloading && (
                <span className="setting-note" role="status">
                  {t('omrLocalDownloading', { percent: language.progress })}
                </span>
              )}
              <button
                className="switch"
                type="button"
                role="switch"
                aria-labelledby={id}
                aria-describedby={`${id}-description`}
                aria-checked={language.enabled}
                disabled={disabled || pending !== null}
                onClick={() => void toggle(language)}
              >
                <span />
              </button>
            </div>
          </div>
        );
      })}
    </>
  );
}
