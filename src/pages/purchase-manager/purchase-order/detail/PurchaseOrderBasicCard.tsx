import { EditOutlined } from '@ant-design/icons';
import { Link } from '@umijs/max';
import { Button } from 'antd';
import { Panel } from '@/components/Panel';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import purchaseZh from '@/locales/zh-CN/purchase';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { orderDetailPath } from '@/pages/sales-manager/sales-order/shared';
import { dateText } from '@/utils/date';
import {
  PurchaseBusinessTag,
  termLabelKey,
  VoucherPreviewTrigger,
} from '../../shared/ui';

export function PurchaseOrderBasicCard({
  order,
  rev,
  canUpdate,
  advPercent,
  dirPercent,
  advMode,
  advanceCents,
  directCents,
  supplierReceivedCents,
  onEdit,
}: {
  order: Purchase.PurchaseOrder;
  rev?: Purchase.PurchaseOrderRevision | null;
  canUpdate: boolean;
  advPercent: number;
  dirPercent: number;
  advMode: 'NONE' | 'PARTIAL' | 'FULL';
  advanceCents: bigint;
  directCents: bigint;
  supplierReceivedCents: bigint;
  onEdit: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  return (
    <Panel
      title={t('purchase.lockedSplitTitle', '采购与锁定拆分')}
      action={
        !order.cancelled && canUpdate ? (
          <Button size="small" onClick={onEdit}>
            <EditOutlined aria-hidden="true" />
            {t('purchase.editExternalNumberShort', '修改第三方单号')}
          </Button>
        ) : undefined
      }
    >
      <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.linkedOrderLabel', '关联订单')}
          </dt>
          <dd className="m-0">
            {order.orderId && order.orderNumber ? (
              <Link
                to={`${orderDetailPath(order.orderId)}?tab=purchases`}
                className="font-mono"
              >
                {order.orderNumber}
              </Link>
            ) : (
              t('purchase.independentShort', '独立采购 · 公司内部支出')
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.colSupplier', '供应商')}
          </dt>
          <dd className="m-0 font-medium">{rev?.supplierName || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.purchaser', '采购人')}
          </dt>
          <dd className="m-0">{order.purchaserName || '—'}</dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.externalNumber', '第三方采购单号')}
          </dt>
          <dd className="m-0 font-mono">
            {order.externalNumber || t('purchase.notFilled', '未填写')}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.status', '状态')}
          </dt>
          <dd className="m-0">
            <PurchaseBusinessTag order={order} />
          </dd>
        </div>
        <div>
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.businessDate', '业务日期')}
          </dt>
          <dd className="m-0">
            {rev?.businessDate ? rev.businessDate.slice(0, 10) : '—'}
          </dd>
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <dt className="text-xs text-[var(--ant-color-text-secondary)]">
            {t('purchase.purchaseRemark', '采购备注')}
          </dt>
          <dd className="m-0 whitespace-pre-wrap">{rev?.remark || '—'}</dd>
        </div>
        {(rev?.reviewComment || rev?.rejectReason) && (
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-xs text-[var(--ant-color-text-secondary)]">
              {rev.reviewComment
                ? t('purchase.approvalComment', '审批意见')
                : t('order.rejectReasonLabel', '驳回原因')}
            </dt>
            <dd className="m-0 whitespace-pre-wrap break-words">
              {rev.reviewComment || rev.rejectReason}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-4 border-t border-[var(--ant-color-border-secondary)] pt-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <strong className="text-sm">
            {t('purchase.splitApprovalTitle', '审批锁定拆分')}
          </strong>
          <span className={styles.muted}>
            {t(
              'purchase.splitApprovalHint',
              '供应商累计已收＝员工实际垫付＋公司直接实付（员工报销不重复计入）',
            )}
          </span>
        </div>
        <div className="mb-3 flex h-2.5 overflow-hidden rounded-full bg-black/5">
          {advPercent > 0 && (
            <div
              className="bg-emerald-500"
              style={{ width: `${advPercent}%` }}
            />
          )}
          {dirPercent > 0 && (
            <div className="bg-blue-500" style={{ width: `${dirPercent}%` }} />
          )}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded border border-[var(--ant-color-success-border)] bg-[var(--ant-color-success-bg)] p-3">
            <div className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.colEmployeeAdvance', '员工垫付（CNY）')}（
              {advMode === 'FULL'
                ? t('purchase.advanceFull', '全额垫付')
                : advMode === 'PARTIAL'
                  ? t('purchase.advancePartial', '部分垫付')
                  : t('purchase.advanceNone', '不垫付')}
              ）
            </div>
            <div className="mt-1 text-base font-semibold text-[var(--ant-color-success)]">
              {cny(rev?.advanceAmount)}
            </div>
            {advanceCents > 0n && (
              <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                {rev?.employeeName || '—'} ·{' '}
                {rev?.advancedAt ? dateText(rev.advancedAt) : '—'} ·{' '}
                <VoucherPreviewTrigger attachments={rev?.advanceAttachments} />
              </div>
            )}
            {advanceCents <= 0n && (
              <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                {t('purchase.noEmployeeAdvance', '无员工垫付')}
              </div>
            )}
          </div>
          <div className="rounded border border-[var(--ant-color-primary-border)] bg-[var(--ant-color-primary-bg)] p-3">
            <div className="text-xs text-[var(--ant-color-text-secondary)]">
              {t('purchase.colCompanyDirect', '公司直付额（CNY）')}
            </div>
            <div className="mt-1 text-base font-semibold text-[var(--ant-color-primary-text)]">
              {cny(rev?.directAmount)}
            </div>
            {directCents > 0n && (
              <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
                {t(
                  `purchase.${termLabelKey(rev?.paymentTerm)}`,
                  (purchaseZh as Record<string, string>)[
                    termLabelKey(rev?.paymentTerm)
                  ],
                )}{' '}
                ·{' '}
                {rev?.paymentTerm === 'SPLIT'
                  ? t(
                      'purchase.termSplitHint',
                      '审批通过生成订金，验收通过生成尾款',
                    )
                  : rev?.paymentTerm === 'ON_ACCEPTANCE'
                    ? t(
                        'purchase.termOnAcceptanceHint',
                        '审批及验收通过后自动生成全款待付',
                      )
                    : t(
                        'purchase.termPrepaidHint',
                        '业务审批通过后自动生成全款待付',
                      )}
                {rev?.invoiceRequired
                  ? ` · ${t('purchase.invoiceRequiredLabel', '须票后付款')}`
                  : ''}
              </div>
            )}
          </div>
          <div className="rounded border border-[var(--ant-color-border-secondary)] p-3">
            <div className="text-xs text-[var(--ant-color-text-secondary)]">
              {t(
                'purchase.supplierCumulativeReceived',
                '供应商累计已收（CNY）',
              )}
            </div>
            <div className="mt-1 text-base font-semibold">
              {cny(centsText(supplierReceivedCents))}
            </div>
            <div className="mt-1 text-xs text-[var(--ant-color-text-secondary)]">
              {t(
                'purchase.supplierCumulativeHint',
                '等于员工实际垫付 + 公司直接实付（员工报销不重复计入）',
              )}
            </div>
          </div>
        </div>
      </div>
    </Panel>
  );
}
