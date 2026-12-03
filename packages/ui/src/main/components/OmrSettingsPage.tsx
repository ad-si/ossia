import { useEffect, useState } from 'react';

import type {
  ManagementPreferences,
  OmrService,
  OmrSettingsChange,
} from '../../generated/protocol.ts';
import { useI18n } from '../../i18n.tsx';
import { Segmented } from './ui.tsx';

export function OmrSettingsPage({
  native,
  preferences,
  busy,
  onOmrSave,
  onOmrClearToken,
}: {
  native: boolean;
  preferences: ManagementPreferences | null;
  busy: boolean;
  onOmrSave: (change: OmrSettingsChange) => Promise<boolean>;
  onOmrClearToken: (service: OmrService) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const disabled = !native || !preferences || busy;
  const [omrService, setOmrService] = useState<OmrService>(preferences?.omrService ?? 'custom');
  const [omrUrl, setOmrUrl] = useState(preferences?.omrUrl ?? '');
  const [omrToken, setOmrToken] = useState('');
  const [omrBusy, setOmrBusy] = useState(false);
  const [omrError, setOmrError] = useState('');
  const keyConfigured =
    omrService === 'ossia'
      ? Boolean(preferences?.omrTokenMasked)
      : Boolean(preferences?.omrCustomTokenMasked);
  const maskedKey =
    omrService === 'ossia' ? preferences?.omrTokenMasked : preferences?.omrCustomTokenMasked;
  const serviceDirty = omrService !== (preferences?.omrService ?? 'custom');
  const saveVisible = serviceDirty || !keyConfigured;

  useEffect(() => {
    setOmrService(preferences?.omrService ?? 'custom');
    setOmrUrl(preferences?.omrUrl ?? '');
    setOmrToken('');
  }, [preferences?.omrService, preferences?.omrUrl]);

  async function saveOmr(event: React.FormEvent) {
    event.preventDefault();
    setOmrBusy(true);
    setOmrError('');
    try {
      if (
        await onOmrSave({
          service: omrService,
          url: omrService === 'custom' ? omrUrl.trim() || null : null,
          token: omrToken.trim() || null,
          clearUrl: omrService === 'custom' && !omrUrl.trim(),
          clearToken: false,
        })
      ) {
        setOmrToken('');
      } else {
        setOmrError(t('omrSettingsSaveFailed'));
      }
    } finally {
      setOmrBusy(false);
    }
  }

  async function clearOmrToken() {
    setOmrBusy(true);
    setOmrError('');
    try {
      if (!(await onOmrClearToken(omrService))) {
        setOmrError(t('omrSettingsSaveFailed'));
      } else {
        setOmrToken('');
      }
    } finally {
      setOmrBusy(false);
    }
  }

  async function saveOmrService(service: OmrService) {
    setOmrService(service);
    setOmrToken('');
    setOmrError('');
    setOmrBusy(true);
    try {
      const saved = await onOmrSave({
        service,
        url: service === 'custom' ? (preferences?.omrUrl ?? null) : null,
        token: null,
        clearUrl: false,
        clearToken: false,
      });
      if (!saved) setOmrError(t('omrSettingsSaveFailed'));
    } finally {
      setOmrBusy(false);
    }
  }

  async function saveOmrUrl() {
    if (omrService !== 'custom' || !native || !preferences || busy || omrBusy) return;
    const url = omrUrl.trim();
    if (url === (preferences.omrUrl ?? '')) return;
    setOmrBusy(true);
    setOmrError('');
    try {
      if (
        !(await onOmrSave({
          service: 'custom',
          url: url || null,
          token: null,
          clearUrl: !url,
          clearToken: false,
        }))
      ) {
        setOmrError(t('omrSettingsSaveFailed'));
      }
    } finally {
      setOmrBusy(false);
    }
  }

  return (
    <section className="page-section settings-page" aria-labelledby="omr-title">
      <div className="page-intro">
        <h1 id="omr-title">{t('scoreRecognition')}</h1>
        <p>
          {t('scoreRecognitionDescription')}
          <br />
          {t('scoreRecognitionOptional')}
        </p>
      </div>
      <div className="settings-groups">
        <section className="settings-group" aria-labelledby="omr-title">
          <form className="settings-list" onSubmit={(event) => void saveOmr(event)}>
            <div className="settings-row">
              <div className="setting-copy">
                <span className="setting-label" id="omr-enabled-label">
                  {t('omrEnabled')}
                </span>
                <span className="setting-note" id="omr-enabled-description">
                  {t('omrEnabledDescription')}
                </span>
              </div>
              <button
                className="switch"
                type="button"
                role="switch"
                aria-labelledby="omr-enabled-label"
                aria-describedby="omr-enabled-description"
                aria-checked={preferences?.omrEnabled ?? false}
                disabled={disabled || omrBusy}
                onClick={() =>
                  void onOmrSave({
                    service: omrService,
                    enabled: !preferences?.omrEnabled,
                    url: null,
                    token: null,
                    clearUrl: false,
                    clearToken: false,
                  })
                }
              >
                <span />
              </button>
            </div>
            {preferences?.omrEnabled && (
              <>
                <div className="settings-row">
                  <div className="setting-copy">
                    <span className="setting-label">{t('omrService')}</span>
                    <span className="setting-note">{t('omrServiceDescription')}</span>
                  </div>
                  <Segmented
                    ariaLabel={t('omrService')}
                    value={omrService}
                    disabled={!native || !preferences || busy || omrBusy}
                    options={[
                      { value: 'ossia', label: t('omrServiceOssia') },
                      { value: 'custom', label: t('omrServiceCustom') },
                    ]}
                    onChange={(value) => void saveOmrService(value as OmrService)}
                  />
                </div>
                {omrService === 'custom' && (
                  <div className="settings-row github-token-row">
                    <div className="setting-copy">
                      <span className="setting-label">{t('omrUrl')}</span>
                      <span className="setting-note">{t('omrUrlDescription')}</span>
                    </div>
                    <div className="github-token-control">
                      <input
                        className="github-token-input omr-settings-input"
                        type="text"
                        inputMode="url"
                        autoComplete="off"
                        spellCheck={false}
                        aria-label={t('omrUrl')}
                        placeholder="https://omr.example.com"
                        value={omrUrl}
                        disabled={!native || !preferences || busy || omrBusy}
                        onChange={(event) => {
                          setOmrUrl(event.target.value);
                          setOmrError('');
                        }}
                        onBlur={() => void saveOmrUrl()}
                      />
                    </div>
                  </div>
                )}
                <div className="settings-row github-token-row">
                  <div className="setting-copy">
                    <span className="setting-label">{t('omrToken')}</span>
                    <span className="setting-note">{t('omrTokenDescription')}</span>
                  </div>
                  <div className="github-token-control">
                    {keyConfigured ? (
                      <div className="github-token-configured">
                        <code className="github-token-masked">{maskedKey}</code>
                        {serviceDirty && (
                          <button
                            className="secondary-button"
                            type="submit"
                            disabled={!native || !preferences || busy || omrBusy}
                          >
                            {omrBusy ? t('working') : t('save')}
                          </button>
                        )}
                        <button
                          className="secondary-button"
                          type="button"
                          disabled={!native || !preferences || busy || omrBusy}
                          onClick={() => void clearOmrToken()}
                        >
                          {t('remove')}
                        </button>
                      </div>
                    ) : (
                      <div className="omr-settings-inline">
                        <input
                          className="github-token-input omr-settings-input"
                          type="password"
                          autoComplete="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          aria-label={t('omrToken')}
                          placeholder={t('omrToken')}
                          value={omrToken}
                          disabled={!native || !preferences || busy || omrBusy}
                          onChange={(event) => {
                            setOmrToken(event.target.value);
                            setOmrError('');
                          }}
                        />
                        <div className="omr-settings-actions">
                          <button
                            className="secondary-button"
                            type="submit"
                            disabled={!native || !preferences || busy || omrBusy || !saveVisible}
                          >
                            {omrBusy ? t('working') : t('save')}
                          </button>
                        </div>
                      </div>
                    )}
                    {omrError && (
                      <p className="github-token-error" role="alert">
                        {omrError}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </form>
        </section>
      </div>
    </section>
  );
}
