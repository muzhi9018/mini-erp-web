import { useMutation, useQuery } from '@tanstack/react-query';
import { history, Link, useAccess, useModel } from '@umijs/max';
import {
  App,
  Button,
  DatePicker,
  Empty,
  Input,
  Modal,
  Select,
  Tag,
} from 'antd';
import dayjs from 'dayjs';
import { useEffect, useRef, useState } from 'react';
import { GridTable } from '@/components/GridTable';
import { Paginator } from '@/components/Paginator';
import { QueryStatus } from '@/components/QueryStatus';
import WorkspacePage from '@/components/WorkspacePage';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import { useUserScopeKey } from '@/hooks/useUserScopeKey';
import problemZh from '@/locales/zh-CN/problem';
import ExecutePaymentModal from '@/pages/finance-manager/payment-order/ExecutePaymentModal';
import { useFinanceRefresh } from '@/pages/finance-manager/refresh';
import {
  cny,
  type IdempotentSubmission,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import {
  ActionCell,
  type RowActionItem,
} from '@/pages/purchase-manager/shared/ui';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { useStyles } from '@/pages/sales-manager/shared/style';
import { pageSize } from '@/pages/sales-manager/shared/ui';
import {
  getProblemDetail,
  listProblems,
  startProblemProcessing,
  statProblems,
} from '@/services/sales/salesOrderProblem';
import { errorMessage } from '@/utils/error';
import { money } from '@/utils/money';
import { cleanInput } from '@/utils/string';
import ProblemForm from './ProblemForm';
import {
  ArrangeCompensationModal,
  CloseProblemModal,
  FinanceConfirmModal,
  ReconfirmModal,
  SupplementModal,
  VoidProblemModal,
} from './ProblemModals';
import {
  COMPENSATION_PROGRESSES,
  CompensationProgressTag,
  DeductionStatusTag,
  FinanceConfirmStatusTag,
  PROBLEM_STATUSES,
  ProblemStatusTag,
  problemDetailPath,
  problemTypeKey,
} from './shared';

type ListFilter = {
  problemNumber: string;
  orderNumber: string;
  customerName: string;
  salespersonName: string;
  status?: Sales.ProblemStatus;
  compensationProgress?: Sales.ProblemCompensationProgress;
  discoveredFrom?: string;
  discoveredTo?: string;
  page: number;
};

type SavedListState = {
  draft: ListFilter;
  applied: ListFilter;
  scrollTop?: number;
};

const emptyFilter = (): ListFilter => ({
  problemNumber: '',
  orderNumber: '',
  customerName: '',
  salespersonName: '',
  status: undefined,
  compensationProgress: undefined,
  discoveredFrom: undefined,
  discoveredTo: undefined,
  page: 1,
});

function storageKey(scopeKey: string) {
  return `problem-order-list:${scopeKey}`;
}

function loadListState(scopeKey: string): SavedListState {
  const defaults: SavedListState = {
    draft: emptyFilter(),
    applied: emptyFilter(),
  };
  try {
    const raw = window.sessionStorage.getItem(storageKey(scopeKey));
    if (!raw) return defaults;
    const saved = JSON.parse(raw) as Partial<SavedListState>;
    return {
      draft: { ...defaults.draft, ...saved.draft },
      applied: { ...defaults.applied, ...saved.applied },
      scrollTop: typeof saved.scrollTop === 'number' ? saved.scrollTop : 0,
    };
  } catch {
    return defaults;
  }
}

function findScrollContainer(): HTMLElement | null {
  return (
    document.querySelector<HTMLElement>('.ant-layout-content') ??
    (document.scrollingElement as HTMLElement | null)
  );
}

type ModalIntent =
  | {
      type:
        | 'confirm'
        | 'change'
        | 'reconfirm'
        | 'supplement'
        | 'arrange'
        | 'close'
        | 'void';
      id: Sales.Id;
    }
  | undefined;

function EmbeddedProblemFormModal({
  scopeKey,
  formId,
  onClose,
}: {
  scopeKey: string;
  formId: Sales.Id | 'new';
  onClose: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickingOrder, setPickingOrder] = useState(false);

  const triggerRef = useRef<HTMLElement | null>(null);
  if (!triggerRef.current && typeof document !== 'undefined') {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body) {
      triggerRef.current = active;
    }
  }
  useRestoreFocus(undefined, triggerRef.current);

  const editFormQuery = useQuery({
    queryKey: ['sales-order-problem', scopeKey, formId],
    queryFn: () => getProblemDetail(formId as Sales.Id),
    enabled: formId !== 'new',
    retry: false,
    refetchOnMount: 'always',
  });

  const restoreTrigger = () => {
    const target = triggerRef.current;
    window.setTimeout(() => {
      if (
        target?.isConnected &&
        (!document.activeElement ||
          document.activeElement === document.body ||
          document.activeElement === document.documentElement)
      ) {
        target.focus({ preventScroll: true });
      }
    }, 180);
  };

  const { allowNavigation, close } = useDirtyClose(dirty, busy, () => {
    onClose();
    restoreTrigger();
  });

  return (
    <Modal
      open
      width={920}
      destroyOnHidden
      keyboard={!pickingOrder}
      footer={null}
      className={styles.problemModal}
      title={
        formId === 'new'
          ? t('problem.createTitle', '新建问题单')
          : editFormQuery.data
            ? `${t('problem.editTitle', '编辑问题单')} · ${editFormQuery.data.problemNumber}`
            : t('problem.editTitle', '编辑问题单')
      }
      onCancel={close}
    >
      {formId === 'new' ? (
        <ProblemForm
          key={`${scopeKey}:new`}
          embedded
          onDirtyChange={setDirty}
          onPendingChange={setBusy}
          onPickingOrderChange={setPickingOrder}
          onFinished={() => {
            allowNavigation();
            onClose();
          }}
          onCancelEmbedded={close}
        />
      ) : editFormQuery.data ? (
        <ProblemForm
          key={`${scopeKey}:${editFormQuery.data.id}:${editFormQuery.data.version}`}
          embedded
          problem={editFormQuery.data}
          onDirtyChange={setDirty}
          onPendingChange={setBusy}
          onPickingOrderChange={setPickingOrder}
          onReload={() => void editFormQuery.refetch()}
          onFinished={() => {
            allowNavigation();
            onClose();
          }}
          onCancelEmbedded={close}
        />
      ) : (
        <QueryStatus
          pending={editFormQuery.isPending}
          error={editFormQuery.error}
          retry={() => editFormQuery.refetch()}
        />
      )}
    </Modal>
  );
}

export default function ProblemOrderListPage() {
  const scopeKey = useUserScopeKey();
  return <ProblemOrderListContent key={scopeKey} scopeKey={scopeKey} />;
}

function ProblemOrderListContent({ scopeKey }: { scopeKey: string }) {
  const t = useI18n();
  const { styles } = useStyles();
  const { hasPermission } = useAccess();
  const { initialState } = useModel('@@initialState');
  const { message } = App.useApp();
  const refreshFinance = useFinanceRefresh();
  const roleCode = initialState?.currentUser?.roleCode?.toUpperCase();
  const isAgentRole = roleCode === 'AGENT';

  const [initial] = useState(() => loadListState(scopeKey));
  const [draft, setDraft] = useState<ListFilter>(initial.draft);
  const [applied, setApplied] = useState<ListFilter>(initial.applied);
  const [intent, setIntent] = useState<ModalIntent>();
  const [execPaymentId, setExecPaymentId] = useState<Finance.Id>();
  const [formId, setFormId] = useState<Sales.Id | 'new'>();
  const restoredScrollRef = useRef(false);
  const startSubRef = useRef<IdempotentSubmission | undefined>(undefined);

  const persistState = (nextScroll?: number) => {
    try {
      const container = findScrollContainer();
      const scrollTop =
        typeof nextScroll === 'number'
          ? nextScroll
          : Math.max(container?.scrollTop ?? 0, window.scrollY ?? 0);
      window.sessionStorage.setItem(
        storageKey(scopeKey),
        JSON.stringify({
          draft,
          applied,
          scrollTop,
        } satisfies SavedListState),
      );
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    persistState(initial.scrollTop);
  }, [applied, draft, scopeKey]);

  const queryParams: Sales.ProblemQuery = {
    problemNumber: cleanInput(applied.problemNumber),
    orderNumber: cleanInput(applied.orderNumber),
    customerName: cleanInput(applied.customerName),
    salespersonName: cleanInput(applied.salespersonName),
    status: applied.status,
    compensationProgress: applied.compensationProgress,
    discoveredFrom: applied.discoveredFrom,
    discoveredTo: applied.discoveredTo,
    pageNum: applied.page,
    pageSize,
  };

  const statParams: Omit<Sales.ProblemQuery, 'pageNum' | 'pageSize'> = {
    problemNumber: queryParams.problemNumber,
    orderNumber: queryParams.orderNumber,
    customerName: queryParams.customerName,
    salespersonName: queryParams.salespersonName,
    status: queryParams.status,
    compensationProgress: queryParams.compensationProgress,
    discoveredFrom: queryParams.discoveredFrom,
    discoveredTo: queryParams.discoveredTo,
  };

  const listQuery = useQuery({
    queryKey: ['sales-order-problems', scopeKey, queryParams],
    queryFn: () => listProblems(queryParams),
    retry: false,
  });

  const statQuery = useQuery({
    queryKey: ['sales-order-problem-stat', scopeKey, statParams],
    queryFn: () => statProblems(statParams),
    retry: false,
  });

  // 末页记录状态变更或作废导致当前页为空时，自动回退到有效页码
  useEffect(() => {
    if (
      listQuery.data &&
      applied.page > 1 &&
      listQuery.data.records.length === 0 &&
      listQuery.data.total > 0
    ) {
      const maxPage = Math.max(1, Math.ceil(listQuery.data.total / pageSize));
      setApplied((prev) => ({
        ...prev,
        page: Math.min(prev.page - 1, maxPage),
      }));
    }
  }, [applied.page, listQuery.data]);

  // 列表从详情返回后恢复上次滚动位置
  useEffect(() => {
    if (restoredScrollRef.current || !listQuery.data) return;
    restoredScrollRef.current = true;
    if (initial.scrollTop && initial.scrollTop > 0) {
      window.requestAnimationFrame(() => {
        const container = findScrollContainer();
        if (container) container.scrollTop = initial.scrollTop ?? 0;
        if (window.scrollTo) window.scrollTo(0, initial.scrollTop ?? 0);
      });
    }
  }, [initial.scrollTop, listQuery.data]);

  // 列表行操作打开弹窗前加载完整详情（包含版本、明细与关联付款单）
  const intentDetailQuery = useQuery({
    queryKey: ['sales-order-problem', scopeKey, intent?.id],
    queryFn: () => getProblemDetail(intent?.id as Sales.Id),
    enabled: Boolean(intent?.id),
    retry: false,
    refetchOnMount: 'always',
  });

  const startMutation = useMutation({
    mutationFn: (row: Sales.Problem) => {
      const core = { id: row.id, version: row.version };
      const sub = nextSubmissionSafely(startSubRef.current, core);
      if (!sub)
        throw new Error(
          t(
            'problem.valRandomUnavailable',
            '当前浏览器不支持安全随机生成，无法创建幂等请求键',
          ),
        );
      startSubRef.current = sub;
      return startProblemProcessing({ ...core, requestId: sub.requestId });
    },
    onSuccess: () => {
      message.success(t('problem.msgStarted', '问题单已进入处理中'));
      refreshFinance(['problem']);
    },
    onError: (cause) => {
      message.error(
        errorMessage(cause, t('problem.actionFailed', '操作失败，请稍后重试')),
      );
    },
  });

  const canCreate =
    !isAgentRole && hasPermission('sales-manager:sales-order-problem:create');
  const canViewOrder =
    hasPermission('sales-manager:sales-order:query') ||
    hasPermission('sales-manager:sales-order:query-all');

  const hasFilters = Boolean(
    applied.problemNumber ||
      applied.orderNumber ||
      applied.customerName ||
      applied.salespersonName ||
      applied.status ||
      applied.compensationProgress ||
      applied.discoveredFrom ||
      applied.discoveredTo,
  );

  const handleQuery = () => {
    setApplied({ ...draft, page: 1 });
  };

  const handleReset = () => {
    const empty = emptyFilter();
    setDraft(empty);
    setApplied(empty);
  };

  const openDetail = (id: Sales.Id) => {
    persistState();
    history.push(problemDetailPath(id));
  };

  const stat = statQuery.data;
  const originalByCurrency = stat?.originalLossByCurrency ?? [];

  const statusLabel = (status: Sales.ProblemStatus) => {
    if (status === 'CLOSED') return t('problem.statusClosed', '已关闭');
    if (status === 'VOIDED') return t('problem.statusVoided', '已作废');
    if (status === 'PROCESSING') return t('problem.statusProcessing', '处理中');
    return t('problem.statusDraft', '草稿');
  };

  const compLabel = (progress: Sales.ProblemCompensationProgress) => {
    if (progress === 'NO_COMPENSATION')
      return t('problem.compNoCompensation', '无需赔付');
    if (progress === 'PENDING') return t('problem.compPending', '待支付');
    if (progress === 'PARTIAL') return t('problem.compPartial', '部分已付');
    if (progress === 'PAID') return t('problem.compPaid', '已付清');
    return t('problem.compUnknown', '结果待核对');
  };

  const buildRowActions = (row: Sales.Problem): RowActionItem[] => {
    const actions: RowActionItem[] = [
      {
        key: 'detail',
        label: t('problem.actionDetail', '详情'),
        onClick: () => openDetail(row.id),
      },
    ];
    if (row.canEdit) {
      actions.push({
        key: 'edit',
        label: t('problem.actionEdit', '编辑'),
        onClick: () => setFormId(row.id),
      });
    }
    if (row.canStartProcessing) {
      actions.push({
        key: 'start',
        label: t('problem.actionStart', '开始处理'),
        onClick: () => startMutation.mutate(row),
      });
    }
    if (row.canSupplement) {
      actions.push({
        key: 'supplement',
        label: t('problem.actionSupplement', '补充说明'),
        onClick: () => setIntent({ type: 'supplement', id: row.id }),
      });
    }
    if (row.canConfirm) {
      actions.push({
        key: 'confirm',
        label: t('problem.actionConfirm', '财务确认方案'),
        onClick: () => setIntent({ type: 'confirm', id: row.id }),
      });
    }
    if (row.canSubmitChange) {
      actions.push({
        key: 'change',
        label: t('problem.actionSubmitChange', '变更财务方案'),
        onClick: () => setIntent({ type: 'change', id: row.id }),
      });
    }
    if (row.canReconfirm) {
      actions.push({
        key: 'reconfirm',
        label: t('problem.actionReconfirm', '重新确认方案'),
        onClick: () => setIntent({ type: 'reconfirm', id: row.id }),
      });
    }
    if (row.canArrangePayment) {
      actions.push({
        key: 'arrange',
        label: t('problem.actionArrangePay', '安排 / 补记赔付'),
        onClick: () => setIntent({ type: 'arrange', id: row.id }),
      });
    }
    if (row.canClose) {
      actions.push({
        key: 'close',
        label: t('problem.actionClose', '关闭问题单'),
        onClick: () => setIntent({ type: 'close', id: row.id }),
      });
    }
    if (row.canVoid) {
      actions.push({
        key: 'void',
        label: t('problem.actionVoid', '作废'),
        danger: true,
        onClick: () => setIntent({ type: 'void', id: row.id }),
      });
    }
    return actions;
  };

  const intentProblem = intentDetailQuery.data;

  return (
    <WorkspacePage
      title={t('problem.title', '问题订单')}
      subtitle={t(
        'problem.subtitle',
        '独立记录订单问题、原因、双币种损失与人民币赔付；默认公司承担，不自动改写原提成或工资。',
      )}
      actions={
        canCreate ? (
          <Button type="primary" onClick={() => setFormId('new')}>
            {t('problem.newProblem', '新建问题单')}
          </Button>
        ) : undefined
      }
    >
      <div className={styles.stack}>
        {/* 四卡：人民币损失与赔付独立，原币仅分币种溯源，不重复汇总 */}
        <section
          className={styles.stats}
          aria-label={t('problem.title', '问题订单')}
        >
          {[
            {
              key: 'all',
              label: t('problem.statAllProblems', '全部问题单'),
              value: stat ? String(stat.totalCount) : '—',
              note: stat
                ? `${t('problem.statusProcessing', '处理中')} ${stat.processingCount} · ${t('problem.statusDraft', '草稿')} ${stat.draftCount}`
                : '—',
            },
            {
              key: 'loss',
              label: t('problem.statConfirmedLossCny', '确认人民币损失'),
              value: stat ? cny(stat.confirmedLossAmount) : '—',
              note: `${t('problem.statEffectiveNewLoss', '有效新增计损')} ${stat ? cny(stat.newLossAmount) : '—'} · ${t('problem.statOriginalOnlyNote', '不含原币折算')}`,
            },
            {
              key: 'comp',
              label: t('problem.statConfirmedCompCny', '确认赔付总额（CNY）'),
              value: stat ? cny(stat.confirmedCompensationAmount) : '—',
              note: `${t('problem.statEffectivePaid', '有效已付')} ${stat ? cny(stat.paidCompensationAmount) : '—'}`,
            },
            {
              key: 'remaining',
              label: t('problem.statRemainingDueCny', '剩余待付赔付（CNY）'),
              value: stat ? cny(stat.remainingCompensationAmount) : '—',
              note: t(
                'problem.statExceptionGap',
                '默认损失由公司承担 · 例外扣成笔数暂不可用',
              ),
            },
          ].map((item) => (
            <div key={item.key} className={styles.stat}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
              <small>{item.note}</small>
            </div>
          ))}
        </section>

        {/* 双币种规则提示与原销售币种损失溯源（紧凑同条展示，不额外下推列表表头） */}
        <div
          className={`${styles.groupHint} ${styles.problemNotice} !mb-0`}
          role="note"
        >
          <span>
            {t(
              'problem.dualCurrencyBanner',
              '销售币种损失仅用于溯源，不做汇率折算，也不与人民币损失相加。人民币新增损失确认后计入一次经营结果；实际赔付才扣公司 CNY 账户，不重复扣利润。',
            )}
          </span>
          {originalByCurrency.length > 0 && (
            <span className={styles.problemOrigTags}>
              <span className="text-xs text-[var(--ant-color-text-secondary)]">
                {t('problem.statOriginalLossTitle', '原销售币种损失（仅溯源）')}
                ：
              </span>
              {originalByCurrency.map((item) => (
                <Tag
                  key={item.currency}
                  color="blue"
                  className="!m-0 tabular-nums"
                >
                  {item.currency} {money(item.amount, item.currency)} ·{' '}
                  {t('problem.statOriginalLossCount', '{count} 单', {
                    count: item.count,
                  })}
                </Tag>
              ))}
            </span>
          )}
        </div>

        {/* 查询与列表共用面板 */}
        <section
          className={`${styles.panel} ${styles.listRows} ${styles.protoTableRows}`}
        >
          <form
            className={`${styles.queryFilters} ${styles.evenFirst}`}
            onSubmit={(event) => {
              event.preventDefault();
              handleQuery();
            }}
          >
            <div className="erp-query-field">
              <span>{t('problem.filterProblemNumber', '问题单号')}</span>
              <Input
                aria-label={t('problem.filterProblemNumber', '问题单号')}
                allowClear
                placeholder={t(
                  'problem.filterProblemTitlePlaceholder',
                  '输入问题单号',
                )}
                value={draft.problemNumber}
                onChange={(e) =>
                  setDraft({ ...draft, problemNumber: e.target.value })
                }
              />
            </div>
            <div className="erp-query-field">
              <span>{t('problem.filterOrderNumber', '原订单号')}</span>
              <Input
                aria-label={t('problem.filterOrderNumber', '原订单号')}
                allowClear
                placeholder={t(
                  'problem.filterOrderNumberPlaceholder',
                  '输入关联订单号',
                )}
                value={draft.orderNumber}
                onChange={(e) =>
                  setDraft({ ...draft, orderNumber: e.target.value })
                }
              />
            </div>
            <div className="erp-query-field">
              <span>{t('problem.filterCustomer', '客户名称')}</span>
              <Input
                aria-label={t('problem.filterCustomer', '客户名称')}
                allowClear
                placeholder={t('problem.filterCustomer', '客户名称')}
                value={draft.customerName}
                onChange={(e) =>
                  setDraft({ ...draft, customerName: e.target.value })
                }
              />
            </div>
            <div className="erp-query-field">
              <span>{t('problem.filterSalesperson', '销售员')}</span>
              <Input
                aria-label={t('problem.filterSalesperson', '销售员')}
                allowClear
                placeholder={t('problem.filterSalesperson', '销售员')}
                value={draft.salespersonName}
                onChange={(e) =>
                  setDraft({ ...draft, salespersonName: e.target.value })
                }
              />
            </div>
            <div className="erp-query-field">
              <span>{t('problem.filterStatusLabel', '处理状态')}</span>
              <Select
                aria-label={t('problem.filterStatusLabel', '处理状态')}
                allowClear
                placeholder={t('problem.allStatuses', '全部状态')}
                value={draft.status}
                options={PROBLEM_STATUSES.map((s) => ({
                  value: s,
                  label: statusLabel(s),
                }))}
                onChange={(val) => setDraft({ ...draft, status: val })}
              />
            </div>
            <div className="erp-query-field">
              <span>{t('problem.filterCompensation', '赔付状态')}</span>
              <Select
                aria-label={t('problem.filterCompensation', '赔付状态')}
                allowClear
                placeholder={t('problem.allCompensations', '全部赔付状态')}
                value={draft.compensationProgress}
                options={COMPENSATION_PROGRESSES.map((c) => ({
                  value: c,
                  label: compLabel(c),
                }))}
                onChange={(val) =>
                  setDraft({ ...draft, compensationProgress: val })
                }
              />
            </div>
            <div className="erp-query-field erp-query-range">
              <span>{t('problem.filterDiscoveredDate', '发现日期')}</span>
              <DatePicker.RangePicker
                format="YYYY-MM-DD"
                allowEmpty={[true, true]}
                placeholder={[
                  t('problem.startDate', '开始日期'),
                  t('problem.endDate', '结束日期'),
                ]}
                value={[
                  draft.discoveredFrom ? dayjs(draft.discoveredFrom) : null,
                  draft.discoveredTo ? dayjs(draft.discoveredTo) : null,
                ]}
                onChange={(range) =>
                  setDraft({
                    ...draft,
                    discoveredFrom: range?.[0]
                      ? range[0].format('YYYY-MM-DD')
                      : undefined,
                    discoveredTo: range?.[1]
                      ? range[1].format('YYYY-MM-DD')
                      : undefined,
                  })
                }
              />
            </div>
            <div className="erp-query-actions">
              <Button type="primary" htmlType="submit">
                {t('problem.query', '查询')}
              </Button>
              <Button htmlType="button" onClick={handleReset}>
                {t('problem.reset', '重置')}
              </Button>
            </div>
          </form>

          {listQuery.isPending || listQuery.isError ? (
            <div className="p-4">
              <QueryStatus
                pending={listQuery.isPending}
                error={listQuery.error}
                retry={() => listQuery.refetch()}
              />
            </div>
          ) : listQuery.data?.records.length ? (
            <>
              <GridTable
                minimum={1320}
                alignRight={[5, 6, 7]}
                headers={[
                  t('problem.colProblem', '问题单 / 标题'),
                  t('problem.colOrderCustomer', '关联订单 / 客户'),
                  t('problem.colSalesperson', '销售员'),
                  t('problem.colDiscoveredDate', '发现日期'),
                  t('problem.colProcessConfirm', '处理 / 确认'),
                  t('problem.colOriginalLoss', '销售币种损失'),
                  t('problem.colCnyLoss', '人民币损失（CNY）'),
                  t('problem.colCompensation', '赔付总额 / 进度'),
                  t('problem.colCompensationStatus', '赔付状态'),
                  t('problem.colDeduction', '例外扣提成'),
                  t('problem.colActions', '操作'),
                ]}
              >
                {listQuery.data.records.map((row) => {
                  const currency = row.orderCurrency ?? 'CNY';
                  const hasComp = (row.confirmedCompensationAmount ?? 0) > 0;
                  return (
                    <tr key={String(row.id)}>
                      <td className={styles.listTitle}>
                        <Link
                          className="whitespace-nowrap font-mono font-semibold"
                          to={problemDetailPath(row.id)}
                          onClick={() => persistState()}
                        >
                          {row.problemNumber}
                        </Link>
                        <div className="text-xs">{row.title}</div>
                        {row.problemType && (
                          <div className={styles.muted}>
                            {t(
                              `problem.${problemTypeKey(row.problemType)}`,
                              (problemZh as Record<string, string>)[
                                problemTypeKey(row.problemType)
                              ],
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="whitespace-nowrap font-mono text-xs">
                          {canViewOrder ? (
                            <Link
                              to={orderDetailPath(row.orderId)}
                              onClick={() => persistState()}
                            >
                              {row.orderNumber || row.orderId}
                            </Link>
                          ) : (
                            row.orderNumber || row.orderId
                          )}
                        </div>
                        <div className="text-xs">{row.customerName || '—'}</div>
                      </td>
                      <td>{row.salespersonName || '—'}</td>
                      <td className="whitespace-nowrap text-xs tabular-nums">
                        {row.discoveredDate}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <ProblemStatusTag status={row.status} />
                          <FinanceConfirmStatusTag
                            status={row.financeConfirmStatus}
                          />
                        </div>
                      </td>
                      <td className="quote-right tabular-nums">
                        {row.originalLossAmount != null ? (
                          <>
                            <strong>
                              {money(row.originalLossAmount, currency)}
                            </strong>
                            <div className={styles.muted}>
                              {currency} ·{' '}
                              {t('problem.sourceTraceTag', '原币仅溯源')}
                            </div>
                          </>
                        ) : (
                          <span className={styles.muted}>
                            {currency} · {t('problem.notRecorded', '未记录')}
                          </span>
                        )}
                      </td>
                      <td className="quote-right tabular-nums">
                        {row.confirmedLossAmount != null ? (
                          <>
                            <strong>{cny(row.confirmedLossAmount)}</strong>
                            <div className={styles.muted}>
                              {t('problem.newLossInline', '新增计损 {amount}', {
                                amount: cny(row.confirmedNewLossAmount ?? 0),
                              })}
                            </div>
                          </>
                        ) : (
                          <span className={styles.muted}>
                            {t('problem.unconfirmedLossInline', '待财务确认')}
                          </span>
                        )}
                      </td>
                      <td className="quote-right tabular-nums">
                        {hasComp ? (
                          <>
                            <strong>
                              {cny(row.confirmedCompensationAmount)}
                            </strong>
                            <div className={styles.muted}>
                              {t(
                                'problem.compPaidUnpaidInline',
                                '已付 {paid} · 待付 {remaining}',
                                {
                                  paid: cny(row.paidCompensationAmount ?? 0),
                                  remaining: cny(
                                    row.remainingCompensationAmount ?? 0,
                                  ),
                                },
                              )}
                            </div>
                          </>
                        ) : row.compensationProgress === 'NO_COMPENSATION' ? (
                          <span className={styles.muted}>
                            {t('problem.compNoCompensation', '无需赔付')}
                          </span>
                        ) : (
                          <span className={styles.muted}>—</span>
                        )}
                      </td>
                      <td>
                        <CompensationProgressTag
                          progress={row.compensationProgress}
                          financeConfirmStatus={row.financeConfirmStatus}
                        />
                        {row.hasUnknownTransaction && (
                          <div className="text-xs text-[var(--ant-color-error)]">
                            {t('problem.compUnknownInline', '含结果待核对交易')}
                          </div>
                        )}
                      </td>
                      <td>
                        <DeductionStatusTag status={row.deductionStatus} />
                        {row.deductionStatus === 'PENDING' &&
                          row.confirmedDeductionAmount != null && (
                            <div className={`${styles.muted} tabular-nums`}>
                              {t(
                                'problem.deductionAmountInline',
                                '拟扣 {amount}',
                                {
                                  amount: cny(row.confirmedDeductionAmount),
                                },
                              )}
                            </div>
                          )}
                      </td>
                      <td>
                        <ActionCell actions={buildRowActions(row)} />
                      </td>
                    </tr>
                  );
                })}
              </GridTable>
              <footer className={styles.listPager}>
                <span className={styles.muted}>
                  {t('problem.recordCount', '共 {count} 条', {
                    count: listQuery.data.total,
                  })}
                </span>
                <Paginator
                  page={applied.page}
                  total={listQuery.data.total}
                  onChange={(nextPage) =>
                    setApplied({ ...applied, page: nextPage })
                  }
                />
              </footer>
            </>
          ) : (
            <div className="p-8">
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={
                  hasFilters
                    ? t('problem.emptyFiltered', '未找到符合筛选条件的问题订单')
                    : t('problem.empty', '暂无问题订单')
                }
              >
                {hasFilters ? (
                  <Button onClick={handleReset}>
                    {t('problem.resetFilters', '重置筛选')}
                  </Button>
                ) : canCreate ? (
                  <Button type="primary" onClick={() => setFormId('new')}>
                    {t('problem.newProblem', '新建问题单')}
                  </Button>
                ) : null}
              </Empty>
            </div>
          )}
        </section>
      </div>

      {/* 列表快捷弹窗 */}
      {(intent?.type === 'confirm' || intent?.type === 'change') &&
        intentProblem && (
          <FinanceConfirmModal
            problem={intentProblem}
            mode={intent.type}
            onCancel={() => setIntent(undefined)}
            onSaved={() => setIntent(undefined)}
            onReload={() => void intentDetailQuery.refetch()}
          />
        )}
      {intent?.type === 'reconfirm' && intentProblem && (
        <ReconfirmModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
          onReload={() => void intentDetailQuery.refetch()}
          onEditChange={() =>
            setIntent({ type: 'change', id: intentProblem.id })
          }
        />
      )}
      {intent?.type === 'supplement' && intentProblem && (
        <SupplementModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
        />
      )}
      {intent?.type === 'arrange' && intentProblem && (
        <ArrangeCompensationModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
          onExecutePayment={(payId) => {
            setIntent(undefined);
            setExecPaymentId(payId);
          }}
        />
      )}
      {intent?.type === 'close' && intentProblem && (
        <CloseProblemModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
        />
      )}
      {intent?.type === 'void' && intentProblem && (
        <VoidProblemModal
          problem={intentProblem}
          onCancel={() => setIntent(undefined)}
          onSaved={() => setIntent(undefined)}
        />
      )}
      {execPaymentId && (
        <ExecutePaymentModal
          paymentId={execPaymentId}
          onCancel={() => setExecPaymentId(undefined)}
          onSaved={() => {
            setExecPaymentId(undefined);
            refreshFinance(['account', 'ledger', 'purchase', 'problem']);
          }}
        />
      )}
      {formId && (
        <EmbeddedProblemFormModal
          scopeKey={scopeKey}
          formId={formId}
          onClose={() => setFormId(undefined)}
        />
      )}
    </WorkspacePage>
  );
}
