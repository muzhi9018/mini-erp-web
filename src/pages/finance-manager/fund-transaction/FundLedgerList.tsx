import { ReloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@umijs/max';
import { Alert, Button, DatePicker, Input, Select } from 'antd';
import { createStyles } from 'antd-style';
import type { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import { useStyles } from '@/components/WorkspacePage/index.style';
import {
  listFundTransactions,
  statFundTransactions,
} from '@/services/finance/fundTransaction';
import { errorMessage } from '@/utils/error';
import { useFinanceScopeKey } from '../role';
import { useFinanceText } from '../shared';
import FundDetailModal from './FundDetailModal';
import { FundLedgerStats } from './FundLedgerStats';
import { LedgerTable, transactionTypeKey, transactionTypes } from './shared';
import { useAccountFilterOptions } from './useAccountFilterOptions';

const { RangePicker } = DatePicker;
const pageSize = 15;

const useLedgerStyles = createStyles(({ css }) => ({
  form: css`
    @media (min-width: 801px) {
      .erp-query-field.ledger-date-field {
        flex: 1 1 270px;
        max-width: 270px;
      }
    }
    @media (max-width: 640px) {
      .erp-query-field.ledger-mobile-full {
        flex: 1 1 100%;
        max-width: none;
      }
    }
  `,
}));

type Range = [Dayjs | null, Dayjs | null] | null;
type LedgerApplied = Finance.FundTransactionFilter;

export default function FundLedgerList({
  canBalance,
  canCorrect,
  canRefund,
}: {
  canBalance: boolean;
  canCorrect: boolean;
  canRefund: boolean;
}) {
  const f = useFinanceText();
  const { styles } = useStyles();
  const { styles: ledgerStyles } = useLedgerStyles();
  const scopeKey = useFinanceScopeKey();
  const initialParams =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : undefined;
  const initialAccountId = initialParams?.get('accountId') || undefined;
  const fromAccountId = initialParams?.get('fromAccount') || undefined;
  const fromAccountTitle = initialParams?.get('fromAccountTitle') || undefined;
  const [ledgerNumber, setLedgerNumber] = useState('');
  const [sourceNumber, setSourceNumber] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [accountId, setAccountId] = useState<string | undefined>(
    initialAccountId,
  );
  const [transactionType, setTransactionType] =
    useState<Finance.TransactionType>();
  const [counterparty, setCounterparty] = useState('');
  const [occurredRange, setOccurredRange] = useState<Range>(null);
  const [postedRange, setPostedRange] = useState<Range>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [applied, setApplied] = useState<LedgerApplied>(() =>
    initialAccountId ? { accountId: initialAccountId } : {},
  );
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<Finance.Id>();
  const optionsQuery = useAccountFilterOptions();
  const serverFilter = applied;
  const listQuery = useQuery({
    queryKey: [
      'fund-transactions',
      scopeKey,
      { ...serverFilter, pageNum: page, pageSize },
    ],
    queryFn: () =>
      listFundTransactions({
        ...serverFilter,
        pageNum: page,
        pageSize,
      }),
    retry: false,
  });
  const statQuery = useQuery({
    queryKey: ['fund-stat', scopeKey, serverFilter],
    queryFn: () => statFundTransactions(serverFilter),
    retry: false,
  });
  const submitQuery = () => {
    setApplied({
      ledgerNumber: ledgerNumber.trim() || undefined,
      sourceNumber: sourceNumber.trim() || undefined,
      orderNumber: orderNumber.trim() || undefined,
      accountId,
      transactionType,
      counterparty: counterparty.trim() || undefined,
      occurredFrom: occurredRange?.[0]?.format('YYYY-MM-DD'),
      occurredTo: occurredRange?.[1]?.format('YYYY-MM-DD'),
      postedFrom: postedRange?.[0]?.format('YYYY-MM-DD'),
      postedTo: postedRange?.[1]?.format('YYYY-MM-DD'),
    });
    setPage(1);
  };
  const reset = () => {
    setLedgerNumber('');
    setSourceNumber('');
    setOrderNumber('');
    setAccountId(undefined);
    setTransactionType(undefined);
    setCounterparty('');
    setOccurredRange(null);
    setPostedRange(null);
    setMoreOpen(false);
    setApplied({});
    setPage(1);
  };
  const stat = statQuery.data;
  const statPending = statQuery.isPending;
  const statError = statQuery.error;
  const refetchStat = () => {
    void statQuery.refetch();
  };
  const records = listQuery.data?.records ?? [];
  const total = listQuery.data?.total ?? 0;
  const listPending = listQuery.isPending;
  const listError = listQuery.error;
  const listSuccess = listQuery.isSuccess;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (!listSuccess) return;
    if (page > pageCount) setPage(pageCount);
  }, [listSuccess, page, pageCount]);
  const refetchList = () => {
    void listQuery.refetch();
  };
  return (
    <div className={styles.stack}>
      {fromAccountId && (
        <div
          className={`${styles.groupHint} !mb-0 flex flex-wrap items-center justify-between gap-2`}
          role="note"
        >
          <span>
            {f('companyAccount')}：{fromAccountTitle || fromAccountId}
          </span>
          <Link
            to={`/finance-manager/company-account/${encodeURIComponent(fromAccountId)}`}
          >
            {f('backToAccount')}
          </Link>
        </div>
      )}
      <FundLedgerStats
        stat={stat}
        pending={statPending}
        error={statError}
        onRefresh={refetchStat}
      />
      {optionsQuery.isError && (
        <Alert
          showIcon
          type="error"
          title={f('accountFilterLoadFailed')}
          description={errorMessage(optionsQuery.error, f('actionFailed'))}
          action={
            <Button size="small" onClick={() => optionsQuery.refetch()}>
              {f('refresh')}
            </Button>
          }
        />
      )}
      {optionsQuery.limited && !optionsQuery.isError && (
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {f('accountFilterLimitedHint')}
        </div>
      )}
      <section
        className={`${styles.panel} ${styles.listRows} ${styles.protoTableRows}`}
      >
        <form
          className={`${styles.queryFilters} ${ledgerStyles.form}`}
          onSubmit={(event) => {
            event.preventDefault();
            submitQuery();
          }}
        >
          <div className="erp-query-field">
            <span>{f('ledgerKeywordLabel')}</span>
            <Input
              disabled
              aria-label={f('ledgerKeywordLabel')}
              title={f('ledgerKeywordBlockedPlaceholder')}
              placeholder={f('ledgerKeywordBlockedPlaceholder')}
            />
          </div>
          <div className="erp-query-field">
            <span>{f('counterpartyContact')}</span>
            <Input
              aria-label={f('counterparty')}
              placeholder={f('counterparty')}
              maxLength={128}
              allowClear
              value={counterparty}
              onChange={(event) => setCounterparty(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{f('companyAccount')}</span>
            <Select
              aria-label={f('companyAccount')}
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              loading={optionsQuery.isPending}
              placeholder={f('allAccounts')}
              value={accountId}
              options={(optionsQuery.data?.accounts ?? []).map((account) => ({
                value: String(account.id),
                label: account.title,
              }))}
              onChange={setAccountId}
            />
          </div>
          <div className="erp-query-field ledger-mobile-full">
            <span>{f('transactionType')}</span>
            <Select
              aria-label={f('transactionType')}
              allowClear
              placeholder={f('allTransactionTypes')}
              value={transactionType}
              options={transactionTypes.map((type) => ({
                value: type,
                label: f(transactionTypeKey(type)),
              }))}
              onChange={setTransactionType}
            />
          </div>
          <div className="erp-query-field ledger-date-field ledger-mobile-full">
            <span>{f('occurredDateRange')}</span>
            <RangePicker
              value={occurredRange}
              format="YYYY-MM-DD"
              allowEmpty={[true, true]}
              placeholder={[f('startDate'), f('endDate')]}
              onChange={(value) =>
                setOccurredRange(
                  value ? [value[0] ?? null, value[1] ?? null] : null,
                )
              }
            />
          </div>
          <div className="erp-query-field ledger-date-field ledger-mobile-full">
            <span>{f('postedDateRange')}</span>
            <RangePicker
              value={postedRange}
              format="YYYY-MM-DD"
              allowEmpty={[true, true]}
              placeholder={[f('startDate'), f('endDate')]}
              onChange={(value) =>
                setPostedRange(
                  value ? [value[0] ?? null, value[1] ?? null] : null,
                )
              }
            />
          </div>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {f('query')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {f('reset')}
            </Button>
            <Button
              icon={<ReloadOutlined aria-hidden="true" />}
              htmlType="button"
              onClick={() => {
                refetchList();
                refetchStat();
              }}
            >
              {f('refresh')}
            </Button>
            <Button
              type="link"
              htmlType="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((open) => !open)}
            >
              {f(moreOpen ? 'collapseMoreFilters' : 'moreFiltersLabel')}
            </Button>
          </div>
          {moreOpen && (
            <div className="flex basis-full flex-wrap items-end gap-4 border-t border-[var(--ant-color-border-secondary)] pt-3">
              <div className="erp-query-field !max-w-none">
                <span>{f('ledgerNumber')}</span>
                <Input
                  aria-label={f('ledgerNumber')}
                  placeholder={f('ledgerNumber')}
                  maxLength={64}
                  allowClear
                  value={ledgerNumber}
                  onChange={(event) => setLedgerNumber(event.target.value)}
                />
              </div>
              <div className="erp-query-field !max-w-none">
                <span>{f('sourceNumber')}</span>
                <Input
                  aria-label={f('sourceNumber')}
                  placeholder={f('sourceNumber')}
                  maxLength={64}
                  allowClear
                  value={sourceNumber}
                  onChange={(event) => setSourceNumber(event.target.value)}
                />
              </div>
              <div className="erp-query-field !max-w-none">
                <span>{f('orderNumber')}</span>
                <Input
                  aria-label={f('orderNumber')}
                  placeholder={f('orderNumber')}
                  maxLength={64}
                  allowClear
                  value={orderNumber}
                  onChange={(event) => setOrderNumber(event.target.value)}
                />
              </div>
            </div>
          )}
        </form>
        {records.length ? (
          <>
            <LedgerTable
              records={records}
              canBalance={canBalance}
              onView={setDetailId}
            />
            <footer className={styles.listPager}>
              <span className={styles.muted}>
                {f('recordCount', { count: total })}
              </span>
              <Paginator page={page} total={total} onChange={setPage} />
            </footer>
          </>
        ) : (
          <QueryStatus
            pending={listPending}
            error={listError}
            retry={refetchList}
            empty={listSuccess ? f('ledgerEmpty') : undefined}
            emptyAction={<Button onClick={submitQuery}>{f('requery')}</Button>}
          />
        )}
      </section>
      {detailId && (
        <FundDetailModal
          id={detailId}
          canBalance={canBalance}
          canCorrect={canCorrect}
          canRefund={canRefund}
          onClose={() => setDetailId(undefined)}
        />
      )}
    </div>
  );
}
