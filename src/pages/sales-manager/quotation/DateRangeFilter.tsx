import { CalendarOutlined } from '@ant-design/icons';
import { createStyles } from 'antd-style';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useI18n } from '@/hooks/useI18n';

const useStyles = createStyles(({ css, token }) => ({
  range: css`
    position: relative; display: flex; flex-direction: column; gap: 5px;
    flex: 0 1 300px; width: 300px; min-width: 0; font-size: 13px; line-height: 20px;
    @media (max-width: 600px) { flex-basis: 100%; width: 100%; }
  `,
  caption: css`font-size: 12px; line-height: 18px; color: ${token.colorTextSecondary};`,
  control: css`
    display: flex; align-items: center; min-width: 0; height: 36px;
    margin: 0; padding: 0 7px; border: 1px solid ${token.colorBorderSecondary};
    min-inline-size: 0;
    border-radius: 8px; background: ${token.colorBgContainer};
    &:focus-within {
      border-color: ${token.colorPrimary};
      box-shadow: 0 0 0 2px ${token.colorPrimaryBg};
    }
    &[data-invalid='true'] { border-color: ${token.colorError}; }
    input {
      flex: 1; width: 0; min-width: 0; height: 32px; padding: 4px;
      border: 0; border-radius: 0; background: transparent; color: ${token.colorText};
      font-size: 13px; line-height: 22px; outline: 0; font-variant-numeric: tabular-nums;
    }
    input:focus { box-shadow: inset 0 -2px ${token.colorPrimary}; }
    button {
      flex: none; display: grid; place-items: center; width: 24px; height: 28px;
      padding: 0; border: 0; border-radius: 4px; background: transparent;
      color: ${token.colorTextSecondary}; font-size: 18px; line-height: 1; cursor: pointer;
    }
    button:hover { color: ${token.colorPrimary}; }
    button:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 1px; }
    svg { width: 15px; height: 15px; }
  `,
  arrow: css`flex: none; padding: 0 4px; color: ${token.colorTextSecondary};`,
  error: css`color: ${token.colorError}; font-size: 12px; line-height: 18px;`,
  popup: css`
    position: absolute; top: calc(100% + 8px); left: 0; z-index: 1050;
    margin: 0; width: 600px; max-width: min(600px, calc(100vw - 32px));
    max-height: calc(100dvh - 32px); overflow: auto; padding: 0;
    border: 1px solid ${token.colorBorderSecondary}; border-radius: 12px;
    background: ${token.colorBgElevated}; color: ${token.colorText};
    box-shadow: 0 10px 36px #10203926; font-size: 13px; line-height: 1.55;
    @media (max-width: 600px) { width: calc(100vw - 32px); }
  `,
  months: css`display: flex;`,
  month: css`
    flex: 1; min-width: 0; padding: 0 12px 10px;
    & + & { border-left: 1px solid ${token.colorBorderSecondary}; }
    header {
      display: flex; align-items: center; justify-content: space-between;
      height: 52px; gap: 4px; border-bottom: 1px solid ${token.colorBorderSecondary};
      margin-bottom: 8px;
    }
    header > div { display: flex; width: 56px; }
    strong { font-size: 15px; }
    header button {
      width: 28px; height: 32px; padding: 0; border: 0; border-radius: 5px;
      background: transparent; color: ${token.colorTextSecondary}; font-size: 22px; cursor: pointer;
    }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; text-align: center; }
    th { height: 30px; font-weight: 400; color: ${token.colorTextSecondary}; }
    td { height: 34px; padding: 0; }
    td button {
      width: 30px; height: 30px; padding: 0; border: 0; border-radius: 5px;
      background: transparent; color: ${token.colorText}; cursor: pointer;
      font: inherit; font-variant-numeric: tabular-nums;
    }
    td button:hover { background: ${token.colorFillAlter}; }
    td button:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: -2px; }
    [aria-current='date'] { box-shadow: inset 0 0 0 1px ${token.colorPrimary}; color: ${token.colorPrimary}; }
    [aria-pressed='true'], [aria-pressed='true']:hover { color: #fff; background: ${token.colorPrimary}; }
  `,
  outside: css`color: ${token.colorTextDisabled};`,
  between: css`background: ${token.colorPrimaryBg};`,
  message: css`
    margin: 0; padding: 9px 14px; border-top: 1px solid ${token.colorBorderSecondary};
    font-size: 12px; color: ${token.colorTextSecondary};
  `,
}));

function parseDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(+date) || date.getUTCFullYear() < 1) return null;
  return date.toISOString().slice(0, 10) === value ? date : null;
}
const iso = (date: Date) => date.toISOString().split('T')[0];
const shiftDay = (value: string, days: number) => {
  const date = parseDate(value);
  if (!date) return value;
  date.setUTCDate(date.getUTCDate() + days);
  return iso(date);
};
const shiftMonth = (value: string, months = 0) => {
  const first = `${value.slice(0, 7)}-01`;
  const date = parseDate(first);
  if (!date) return first;
  date.setUTCMonth(date.getUTCMonth() + months);
  return iso(date);
};
const monthDays = (value: string) => {
  const first = shiftMonth(value);
  const date = parseDate(first);
  if (!date) return [];
  const offset = (date.getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, index) =>
    shiftDay(first, 1 + index - offset),
  );
};
const todayText = () => {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

export default function DateRangeFilter({
  from,
  to,
  onChange,
}: {
  from?: string;
  to?: string;
  onChange: (from?: string, to?: string) => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const [draft, setDraft] = useState({
    from: from ?? '',
    to: to ?? '',
  });
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<'start' | 'end'>('start');
  const [hoverDay, setHoverDay] = useState('');
  const [month, setMonth] = useState(() =>
    shiftMonth(from || to || todayText()),
  );
  const [focus, setFocus] = useState(() => from || to || todayText());
  const [compact, setCompact] = useState(false);
  const popupRef = useRef<HTMLDialogElement>(null);
  const firstInput = useRef<HTMLInputElement>(null);
  const focusRef = useRef('');
  const skipBlurRef = useRef(false);
  const suppressFocusRef = useRef(false);
  const [focusVersion, setFocusVersion] = useState(0);
  const applied = { from: from ?? '', to: to ?? '' };

  useEffect(() => {
    setDraft({ from: from ?? '', to: to ?? '' });
  }, [from, to]);
  useEffect(() => {
    const update = () => setCompact(window.innerWidth <= 600);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  useLayoutEffect(() => {
    if (!open || !focusRef.current) return;
    const node = popupRef.current?.querySelector<HTMLButtonElement>(
      `[data-day="${focusRef.current}"]`,
    );
    if (node) {
      node.focus({ preventScroll: true });
      focusRef.current = '';
    }
  });
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (
        popupRef.current?.contains(event.target as Node) ||
        (event.target as HTMLElement).closest('[data-date-range]')
      )
        return;
      close(true);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      close(true, true);
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', onEscape);
    };
  });

  const formatError = (start: string, end: string) =>
    [start, end].some((value) => value && !parseDate(value))
      ? t('quotation.dateFormatInvalid', '请输入有效日期，格式为 YYYY-MM-DD。')
      : start && end && start > end
        ? t('quotation.dateInvalid', '报价开始日期须早于或等于结束日期。')
        : '';
  const error = formatError(draft.from, draft.to);

  const commit = (start: string, end: string) => {
    if (formatError(start, end)) return false;
    onChange(start || undefined, end || undefined);
    return true;
  };
  const close = (restore: boolean, returnFocus = false) => {
    if (restore) {
      setDraft(applied);
      skipBlurRef.current = true;
      window.setTimeout(() => {
        skipBlurRef.current = false;
      }, 0);
    }
    setOpen(false);
    setHoverDay('');
    if (returnFocus) focusInput();
  };
  const focusInput = () => {
    suppressFocusRef.current = true;
    firstInput.current?.focus({ preventScroll: true });
    window.setTimeout(() => {
      suppressFocusRef.current = false;
    }, 0);
  };
  const openPopup = (which: 'start' | 'end' = 'start') => {
    const start = parseDate(draft.from) ? draft.from : '';
    const seed = parseDate(which === 'end' ? draft.to : draft.from)
      ? which === 'end'
        ? draft.to
        : draft.from
      : start || todayText();
    const count = compact ? 1 : 2;
    let first = shiftMonth(seed);
    if (start && seed >= shiftMonth(start) && seed < shiftMonth(start, count))
      first = shiftMonth(start);
    else if (which === 'end' && count === 2) first = shiftMonth(seed, -1);
    setMonth(first);
    setFocus(seed);
    setStage(which === 'end' && start ? 'end' : 'start');
    setOpen(true);
  };
  const choose = (value: string) => {
    if (stage === 'start') {
      setDraft({ from: value, to: '' });
      setStage('end');
      setFocus(value);
      focusRef.current = value;
      setFocusVersion((current) => current + 1);
      return;
    }
    const start = draft.from && parseDate(draft.from) ? draft.from : value;
    const [first, last] = [start, value].sort();
    setDraft({ from: first, to: last });
    setOpen(false);
    commit(first, last);
    focusInput();
  };
  const moveFocus = (next: string) => {
    const count = compact ? 1 : 2;
    if (next < month || next >= shiftMonth(month, count))
      setMonth(shiftMonth(next));
    setFocus(next);
    focusRef.current = next;
    setFocusVersion((current) => current + 1);
  };
  const onDayKey = (event: React.KeyboardEvent, day: string) => {
    const deltas: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    let next: string | undefined;
    if (event.key in deltas) next = shiftDay(day, deltas[event.key]);
    else if (event.key === 'Home') {
      const date = parseDate(day);
      if (date) next = shiftDay(day, -((date.getUTCDay() + 6) % 7));
    } else if (event.key === 'End') {
      const date = parseDate(day);
      if (date) next = shiftDay(day, 6 - ((date.getUTCDay() + 6) % 7));
    } else if (event.key === 'PageUp' || event.key === 'PageDown') {
      next = shiftMonth(
        day,
        (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1),
      );
    }
    if (!next) return;
    event.preventDefault();
    moveFocus(next);
  };

  const months = compact ? 1 : 2;
  const weekdays = t('quotation.weekdays', '一,二,三,四,五,六,日').split(',');
  const calendar = Array.from({ length: months }, (_, index) => {
    const current = shiftMonth(month, index);
    const [year, monthPart] = current.split('-').map(Number);
    return (
      <section className={styles.month} key={current}>
        <header>
          <div>
            {index === 0 && (
              <>
                <button
                  type="button"
                  aria-label={t('quotation.prevYear', '上一年')}
                  onClick={() => setMonth(shiftMonth(month, -12))}
                >
                  «
                </button>
                <button
                  type="button"
                  aria-label={t('quotation.prevMonth', '上个月')}
                  onClick={() => setMonth(shiftMonth(month, -1))}
                >
                  ‹
                </button>
              </>
            )}
          </div>
          <strong>
            {t('quotation.monthLabel', '{year}年 {month}月', {
              year,
              month: monthPart,
            })}
          </strong>
          <div>
            {index === months - 1 && (
              <>
                <button
                  type="button"
                  aria-label={t('quotation.nextMonth', '下个月')}
                  onClick={() => setMonth(shiftMonth(month, 1))}
                >
                  ›
                </button>
                <button
                  type="button"
                  aria-label={t('quotation.nextYear', '下一年')}
                  onClick={() => setMonth(shiftMonth(month, 12))}
                >
                  »
                </button>
              </>
            )}
          </div>
        </header>
        <table>
          <thead>
            <tr>
              {weekdays.map((day) => (
                <th scope="col" key={day}>
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }, (_, row) => {
              const week = monthDays(current).slice(row * 7, row * 7 + 7);
              return (
                <tr key={week[0]}>
                  {week.map((day) => {
                    if (day.slice(0, 7) !== current.slice(0, 7))
                      return (
                        <td key={day} className={styles.outside}>
                          <span aria-hidden="true">{Number(day.slice(8))}</span>
                        </td>
                      );
                    const selected = day === draft.from || day === draft.to;
                    const rangeEnd =
                      draft.to ||
                      (stage === 'end' && draft.from && hoverDay
                        ? hoverDay
                        : '');
                    const [rangeMin, rangeMax] =
                      draft.from && rangeEnd
                        ? draft.from <= rangeEnd
                          ? [draft.from, rangeEnd]
                          : [rangeEnd, draft.from]
                        : ['', ''];
                    const inside = Boolean(
                      rangeMin &&
                        rangeMax &&
                        day >= rangeMin &&
                        day <= rangeMax,
                    );
                    return (
                      <td
                        key={day}
                        className={inside ? styles.between : undefined}
                      >
                        <button
                          type="button"
                          data-day={day}
                          aria-label={t('quotation.selectDate', '选择 {date}', {
                            date: day,
                          })}
                          aria-pressed={selected}
                          aria-current={
                            day === todayText() ? 'date' : undefined
                          }
                          tabIndex={day === focus ? 0 : -1}
                          onMouseEnter={() => {
                            if (stage === 'end' && draft.from) setHoverDay(day);
                          }}
                          onMouseLeave={() => {
                            if (hoverDay === day) setHoverDay('');
                          }}
                          onClick={() => choose(day)}
                          onKeyDown={(event) => onDayKey(event, day)}
                        >
                          {Number(day.slice(8))}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>
    );
  });
  void focusVersion;

  return (
    <div
      className={styles.range}
      data-date-range
      data-range-label={t('quotation.quoteDates', '报价日期')}
    >
      <span className={styles.caption}>
        {t('quotation.quoteDates', '报价日期')}
      </span>
      <fieldset
        className={styles.control}
        aria-label={t('quotation.quoteDates', '报价日期')}
        data-invalid={Boolean(error)}
      >
        <input
          ref={firstInput}
          type="text"
          name="start"
          aria-label={t('quotation.dateStart', '报价开始日期')}
          placeholder={t('quotation.dateStartPlaceholder', '开始日期')}
          value={draft.from}
          maxLength={10}
          autoComplete="off"
          inputMode="numeric"
          onChange={(event) =>
            setDraft((previous) => ({
              ...previous,
              from: event.target.value,
            }))
          }
          onFocus={() => {
            if (!open && !suppressFocusRef.current) openPopup('start');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (commit(draft.from, draft.to)) setOpen(false);
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              openPopup('start');
            }
          }}
          onBlur={(event) => {
            const next = event.relatedTarget as HTMLElement | null;
            if (
              skipBlurRef.current ||
              next?.closest('[data-date-range]') ||
              next?.closest('[role="dialog"]')
            )
              return;
            commit(draft.from, draft.to);
          }}
        />
        <span className={styles.arrow} aria-hidden="true">
          →
        </span>
        <input
          type="text"
          name="end"
          aria-label={t('quotation.dateEnd', '报价结束日期')}
          placeholder={t('quotation.dateEndPlaceholder', '结束日期')}
          value={draft.to}
          maxLength={10}
          autoComplete="off"
          inputMode="numeric"
          onChange={(event) =>
            setDraft((previous) => ({ ...previous, to: event.target.value }))
          }
          onFocus={() => {
            if (!open && !suppressFocusRef.current) openPopup('end');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              if (commit(draft.from, draft.to)) setOpen(false);
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              openPopup('end');
            }
          }}
          onBlur={(event) => {
            const next = event.relatedTarget as HTMLElement | null;
            if (
              skipBlurRef.current ||
              next?.closest('[data-date-range]') ||
              next?.closest('[role="dialog"]')
            )
              return;
            commit(draft.from, draft.to);
          }}
        />
        {(draft.from || draft.to) && (
          <button
            type="button"
            aria-label={t('quotation.dateClear', '清除报价日期')}
            onClick={() => {
              close(false);
              setDraft({ from: '', to: '' });
              onChange(undefined, undefined);
              focusInput();
            }}
          >
            ×
          </button>
        )}
        <button
          type="button"
          aria-label={t('quotation.datePanel', '选择报价日期')}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => (open ? close(true) : openPopup('start'))}
        >
          <CalendarOutlined />
        </button>
      </fieldset>
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
      {open && (
        <dialog
          open
          ref={popupRef}
          className={styles.popup}
          aria-label={t('quotation.datePanel', '选择报价日期')}
        >
          <div className={styles.months}>{calendar}</div>
          <p className={styles.message} role="status">
            {stage === 'start'
              ? t('quotation.datePickStart', '请选择开始日期')
              : t('quotation.datePickEnd', '请选择结束日期')}
          </p>
        </dialog>
      )}
    </div>
  );
}
