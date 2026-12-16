import { ReloadOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Input,
  Select,
  Statistic,
} from 'antd';
import type { Dayjs } from 'dayjs';
import { useEffect, useState } from 'react';
import { useStyles } from '@/pages/sales-manager/shared/style';
import {
  errorMessage,
  Paginator,
  QueryStatus,
} from '@/pages/sales-manager/shared/ui';
import {
  listFundTransactions,
  statFundTransactions,
} from '@/services/finance/fundTransaction';
import { cny, useFinanceText } from '../shared';
import FundDetailModal from './FundDetailModal';
import { loadKeywordLedger, summarizeLedger } from './ledgerQuery';
import { LedgerTable, transactionTypeKey, transactionTypes } from './shared';
import { useAccountFilterOptions } from './useAccountFilterOptions';

const { RangePicker } = DatePicker;
const pageSize = 15;

type Range = [Dayjs | null, Dayjs | null] | null;
type LedgerApplied = Finance.FundTransactionFilter & { keyword?: string };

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
  const [keyword, setKeyword] = useState('');
  const [ledgerNumber, setLedgerNumber] = useState('');
  const [sourceNumber, setSourceNumber] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [accountId, setAccountId] = useState<string>();
  const [transactionType, setTransactionType] =
    useState<Finance.TransactionType>();
  const [counterparty, setCounterparty] = useState('');
  const [occurredRange, setOccurredRange] = useState<Range>(null);
  const [postedRange, setPostedRange] = useState<Range>(null);
  const [applied, setApplied] = useState<LedgerApplied>({});
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<Finance.Id>();
  const optionsQuery = useAccountFilterOptions();
  const { keyword: appliedKeyword, ...serverFilter } = applied;
  const trimmedKeyword = appliedKeyword?.trim();
  const hasKeyword = Boolean(trimmedKeyword);
  const listQuery = useQuery({
    queryKey: [
      'fund-transactions',
      { ...serverFilter, pageNum: page, pageSize },
    ],
    queryFn: () =>
      listFundTransactions({
        ...serverFilter,
        pageNum: page,
        pageSize,
      }),
    enabled: !hasKeyword,
    retry: false,
  });
  const statQuery = useQuery({
    queryKey: ['fund-stat', serverFilter],
    queryFn: () => statFundTransactions(serverFilter),
    enabled: !hasKeyword,
    retry: false,
  });
  // 接口缺口：后端没有跨字段 OR 关键词筛选，按字段分别取全量并保留独立条件与客户端去重。
  const keywordQuery = useQuery({
    queryKey: ['fund-transactions-keyword', serverFilter, trimmedKeyword],
    enabled: hasKeyword,
    retry: false,
    queryFn: async () => {
      const records = await loadKeywordLedger(
        serverFilter,
        trimmedKeyword ?? '',
      );
      return { records, stat: summarizeLedger(records) };
    },
  });
  const submitQuery = () => {
    setApplied({
      keyword: keyword.trim() || undefined,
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
    setKeyword('');
    setLedgerNumber('');
    setSourceNumber('');
    setOrderNumber('');
    setAccountId(undefined);
    setTransactionType(undefined);
    setCounterparty('');
    setOccurredRange(null);
    setPostedRange(null);
    setApplied({});
    setPage(1);
  };
  const stat = hasKeyword ? keywordQuery.data?.stat : statQuery.data;
  const statPending = hasKeyword ? keywordQuery.isPending : statQuery.isPending;
  const statError = hasKeyword ? keywordQuery.error : statQuery.error;
  const refetchStat = () => {
    if (hasKeyword) void keywordQuery.refetch();
    else void statQuery.refetch();
  };
  const records = hasKeyword
    ? (keywordQuery.data?.records.slice(
        (page - 1) * pageSize,
        page * pageSize,
      ) ?? [])
    : (listQuery.data?.records ?? []);
  const total = hasKeyword
    ? (keywordQuery.data?.records.length ?? 0)
    : (listQuery.data?.total ?? 0);
  const listPending = hasKeyword ? keywordQuery.isPending : listQuery.isPending;
  const listError = hasKeyword ? keywordQuery.error : listQuery.error;
  const listSuccess = hasKeyword ? keywordQuery.isSuccess : listQuery.isSuccess;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  useEffect(() => {
    if (!listSuccess) return;
    if (page > pageCount) setPage(pageCount);
  }, [listSuccess, page, pageCount]);
  const refetchList = () => {
    if (hasKeyword) void keywordQuery.refetch();
    else void listQuery.refetch();
  };
  return (
    <div className={styles.stack}>
      {statError && (
        <Alert
          showIcon
          type="error"
          title={errorMessage(statError, f('actionFailed'))}
          action={
            <Button size="small" onClick={refetchStat}>
              {f('refresh')}
            </Button>
          }
        />
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card size="small">
          <Statistic
            title={f('statIncome')}
            value={stat ? cny(stat.income) : '—'}
            loading={statPending}
          />
          <div className={styles.muted}>{f('statIncomeHint')}</div>
        </Card>
        <Card size="small">
          <Statistic
            title={f('statExpense')}
            value={stat ? cny(stat.expense) : '—'}
            loading={statPending}
          />
          <div className={styles.muted}>{f('statExpenseHint')}</div>
        </Card>
        <Card size="small">
          <Statistic
            title={f('statNet')}
            value={stat ? cny(stat.net) : '—'}
            loading={statPending}
          />
          <div className={styles.muted}>{f('statNetHint')}</div>
        </Card>
        <Card size="small">
          <Statistic
            title={f('statCount')}
            value={stat?.count ?? '—'}
            loading={statPending}
          />
          <div className={styles.muted}>{f('statCountHint')}</div>
        </Card>
      </div>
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
        <Alert showIcon type="info" title={f('accountFilterLimitedHint')} />
      )}
      <section className={`${styles.panel} ${styles.quoteList}`}>
        <div className={styles.filters}>
          <Input
            aria-label={f('keywordSearch')}
            placeholder={f('keywordSearchPlaceholder')}
            maxLength={64}
            allowClear
            onPressEnter={submitQuery}
            style={{ width: 210 }}
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
          <Input
            aria-label={f('ledgerNumber')}
            placeholder={f('ledgerNumber')}
            maxLength={64}
            allowClear
            onPressEnter={submitQuery}
            style={{ width: 170 }}
            value={ledgerNumber}
            onChange={(event) => setLedgerNumber(event.target.value)}
          />
          <Input
            aria-label={f('sourceNumber')}
            placeholder={f('sourceNumber')}
            maxLength={64}
            allowClear
            onPressEnter={submitQuery}
            style={{ width: 170 }}
            value={sourceNumber}
            onChange={(event) => setSourceNumber(event.target.value)}
          />
          <Input
            aria-label={f('orderNumber')}
            placeholder={f('orderNumber')}
            maxLength={64}
            allowClear
            onPressEnter={submitQuery}
            style={{ width: 160 }}
            value={orderNumber}
            onChange={(event) => setOrderNumber(event.target.value)}
          />
          <Select
            aria-label={f('companyAccount')}
            style={{ width: 180 }}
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
          <Select
            aria-label={f('transactionType')}
            style={{ width: 150 }}
            allowClear
            placeholder={f('allTransactionTypes')}
            value={transactionType}
            options={transactionTypes.map((type) => ({
              value: type,
              label: f(transactionTypeKey(type)),
            }))}
            onChange={setTransactionType}
          />
          <Input
            aria-label={f('counterparty')}
            placeholder={f('counterparty')}
            maxLength={128}
            allowClear
            onPressEnter={submitQuery}
            style={{ width: 160 }}
            value={counterparty}
            onChange={(event) => setCounterparty(event.target.value)}
          />
          <div className="flex items-center gap-1">
            <span className={styles.muted}>{f('occurredDateRange')}</span>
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
          <div className="flex items-center gap-1">
            <span className={styles.muted}>{f('postedDateRange')}</span>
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
          <Button type="primary" onClick={submitQuery}>
            {f('query')}
          </Button>
          <Button onClick={reset}>{f('reset')}</Button>
          <Button
            icon={<ReloadOutlined aria-hidden="true" />}
            onClick={() => {
              refetchList();
              refetchStat();
            }}
          >
            {f('refresh')}
          </Button>
        </div>
        {records.length ? (
          <>
            <LedgerTable
              records={records}
              canBalance={canBalance}
              onView={setDetailId}
            />
            <footer className={styles.templatePager}>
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
