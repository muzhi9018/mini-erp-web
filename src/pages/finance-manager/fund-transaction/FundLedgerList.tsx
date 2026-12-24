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
import { useI18n } from '@/hooks/useI18n';
import financeZh from '@/locales/zh-CN/finance';
import {
  listFundTransactions,
  statFundTransactions,
} from '@/services/finance/fundTransaction';
import { errorMessage } from '@/utils/error';
import { useFinanceScopeKey } from '../role';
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
  const t = useI18n();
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
            {t('finance.companyAccount', '公司账户')}：
            {fromAccountTitle || fromAccountId}
          </span>
          <Link
            to={`/finance-manager/company-account/${encodeURIComponent(fromAccountId)}`}
          >
            {t('finance.backToAccount', '返回原账户')}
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
          title={t('finance.accountFilterLoadFailed', '账户筛选选项加载失败')}
          description={errorMessage(
            optionsQuery.error,
            t('finance.actionFailed', '操作失败，请重试。'),
          )}
          action={
            <Button size="small" onClick={() => optionsQuery.refetch()}>
              {t('finance.refresh', '刷新')}
            </Button>
          }
        />
      )}
      {optionsQuery.limited && !optionsQuery.isError && (
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'finance.accountFilterLimitedHint',
            '当前授权仅可按启用且已启账的公司账户筛选；查询停用账户历史需公司账户资料或余额查询权限。',
          )}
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
            <span>{t('finance.ledgerKeywordLabel', '业务单号 / 名称')}</span>
            <Input
              disabled
              aria-label={t('finance.ledgerKeywordLabel', '业务单号 / 名称')}
              title={t(
                'finance.ledgerKeywordBlockedPlaceholder',
                '暂不可用（请使用更多精确条件查询）',
              )}
              placeholder={t(
                'finance.ledgerKeywordBlockedPlaceholder',
                '暂不可用（请使用更多精确条件查询）',
              )}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('finance.counterpartyContact', '往来对象 / 人员')}</span>
            <Input
              aria-label={t('finance.counterparty', '往来对象')}
              placeholder={t('finance.counterparty', '往来对象')}
              maxLength={128}
              allowClear
              value={counterparty}
              onChange={(event) => setCounterparty(event.target.value)}
            />
          </div>
          <div className="erp-query-field">
            <span>{t('finance.companyAccount', '公司账户')}</span>
            <Select
              aria-label={t('finance.companyAccount', '公司账户')}
              allowClear
              showSearch={{ optionFilterProp: 'label' }}
              loading={optionsQuery.isPending}
              placeholder={t('finance.allAccounts', '全部公司账户')}
              value={accountId}
              options={(optionsQuery.data?.accounts ?? []).map((account) => ({
                value: String(account.id),
                label: account.title,
              }))}
              onChange={setAccountId}
            />
          </div>
          <div className="erp-query-field ledger-mobile-full">
            <span>{t('finance.transactionType', '流水类型')}</span>
            <Select
              aria-label={t('finance.transactionType', '流水类型')}
              allowClear
              placeholder={t('finance.allTransactionTypes', '全部流水类型')}
              value={transactionType}
              options={transactionTypes.map((type) => ({
                value: type,
                label: t(
                  `finance.${transactionTypeKey(type)}`,
                  (financeZh as Record<string, string>)[
                    transactionTypeKey(type)
                  ],
                ),
              }))}
              onChange={setTransactionType}
            />
          </div>
          <div className="erp-query-field ledger-date-field ledger-mobile-full">
            <span>{t('finance.occurredDateRange', '实际发生日期')}</span>
            <RangePicker
              value={occurredRange}
              format="YYYY-MM-DD"
              allowEmpty={[true, true]}
              placeholder={[
                t('finance.startDate', '开始日期'),
                t('finance.endDate', '结束日期'),
              ]}
              onChange={(value) =>
                setOccurredRange(
                  value ? [value[0] ?? null, value[1] ?? null] : null,
                )
              }
            />
          </div>
          <div className="erp-query-field ledger-date-field ledger-mobile-full">
            <span>{t('finance.postedDateRange', '系统入账日期')}</span>
            <RangePicker
              value={postedRange}
              format="YYYY-MM-DD"
              allowEmpty={[true, true]}
              placeholder={[
                t('finance.startDate', '开始日期'),
                t('finance.endDate', '结束日期'),
              ]}
              onChange={(value) =>
                setPostedRange(
                  value ? [value[0] ?? null, value[1] ?? null] : null,
                )
              }
            />
          </div>
          <div className="erp-query-actions">
            <Button type="primary" htmlType="submit">
              {t('finance.query', '查询')}
            </Button>
            <Button htmlType="button" onClick={reset}>
              {t('finance.reset', '重置')}
            </Button>
            <Button
              icon={<ReloadOutlined aria-hidden="true" />}
              htmlType="button"
              onClick={() => {
                refetchList();
                refetchStat();
              }}
            >
              {t('finance.refresh', '刷新')}
            </Button>
            <Button
              type="link"
              htmlType="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((open) => !open)}
            >
              {moreOpen
                ? t('finance.collapseMoreFilters', '收起精确条件')
                : t('finance.moreFiltersLabel', '更多精确条件')}
            </Button>
          </div>
          {moreOpen && (
            <div className="flex basis-full flex-wrap items-end gap-4 border-t border-[var(--ant-color-border-secondary)] pt-3">
              <div className="erp-query-field !max-w-none">
                <span>{t('finance.ledgerNumber', '流水编号')}</span>
                <Input
                  aria-label={t('finance.ledgerNumber', '流水编号')}
                  placeholder={t('finance.ledgerNumber', '流水编号')}
                  maxLength={64}
                  allowClear
                  value={ledgerNumber}
                  onChange={(event) => setLedgerNumber(event.target.value)}
                />
              </div>
              <div className="erp-query-field !max-w-none">
                <span>{t('finance.sourceNumber', '来源业务单号')}</span>
                <Input
                  aria-label={t('finance.sourceNumber', '来源业务单号')}
                  placeholder={t('finance.sourceNumber', '来源业务单号')}
                  maxLength={64}
                  allowClear
                  value={sourceNumber}
                  onChange={(event) => setSourceNumber(event.target.value)}
                />
              </div>
              <div className="erp-query-field !max-w-none">
                <span>{t('finance.orderNumber', '关联订单号')}</span>
                <Input
                  aria-label={t('finance.orderNumber', '关联订单号')}
                  placeholder={t('finance.orderNumber', '关联订单号')}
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
                {t('finance.recordCount', '共 {count} 条', { count: total })}
              </span>
              <Paginator page={page} total={total} onChange={setPage} />
            </footer>
          </>
        ) : (
          <QueryStatus
            pending={listPending}
            error={listError}
            retry={refetchList}
            empty={
              listSuccess
                ? t('finance.ledgerEmpty', '暂无符合条件的实际 CNY 流水。')
                : undefined
            }
            emptyAction={
              <Button onClick={submitQuery}>
                {t('finance.requery', '重新查询')}
              </Button>
            }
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
