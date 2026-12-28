import {
  ModalForm,
  type ProColumns,
  ProFormText,
  ProTable,
} from '@ant-design/pro-components';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Alert, App, Button, Form, Modal, Tooltip } from 'antd';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import purchaseZh from '@/locales/zh-CN/purchase';
import {
  cny,
  type IdempotentSubmission,
  isVersionConflict,
  nextSubmissionSafely,
} from '@/pages/finance-manager/shared';
import {
  createSupplier,
  previewSupplierSync,
  updateSupplier,
} from '@/services/purchase/supplier';
import { errorMessage } from '@/utils/error';
import { cleanInput } from '@/utils/string';
import {
  PaymentExecutionStatusTag,
  SupplierStatusTag,
  stageLabelKey,
} from '../shared/ui';
import { useSupplierStyles } from './index.style';

type SupplierFormValues = {
  name: string;
  contactName: string;
  contactPhone: string;
  accountName: string;
  bankName: string;
  accountNo: string;
};

const requiredRule = (message: string) => [
  { required: true, whitespace: true, message },
];

function buildPayload(
  values: SupplierFormValues,
): Purchase.SupplierCreateInput {
  return {
    name: values.name.trim(),
    contactName: cleanInput(values.contactName) ?? null,
    contactPhone: cleanInput(values.contactPhone) ?? null,
    accountName: values.accountName.trim(),
    bankName: values.bankName.trim(),
    // 严格保留原始文本与前导零，严禁转为数字。
    accountNo: values.accountNo.trim(),
  };
}

export default function SupplierFormModal({
  supplier,
  onCancel,
  onSaved,
}: {
  supplier: Purchase.Supplier | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  useRestoreFocus();
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: supStyles } = useSupplierStyles();
  const { message } = App.useApp();
  const client = useQueryClient();
  const [form] = Form.useForm<SupplierFormValues>();
  const initialValues: SupplierFormValues = {
    name: supplier?.name ?? '',
    contactName: supplier?.contactName ?? '',
    contactPhone: supplier?.contactPhone ?? '',
    accountName: supplier?.accountName ?? '',
    bankName: supplier?.bankName ?? '',
    accountNo: supplier?.accountNo ?? '',
  };
  const watchedValues = Form.useWatch((values) => values, form);
  const currentValues = { ...initialValues, ...watchedValues };
  const [error, setError] = useState<string>();
  const [syncPreview, setSyncPreview] = useState<{
    preview: Purchase.SupplierSyncPreview;
    payload: Purchase.SupplierCreateInput;
  }>();
  const submissionRef = useRef<IdempotentSubmission | undefined>(undefined);
  const syncReturnFocusRef = useRef<HTMLElement | null>(null);

  const dirty = supplier
    ? currentValues.name !== initialValues.name ||
      currentValues.contactName !== initialValues.contactName ||
      currentValues.contactPhone !== initialValues.contactPhone ||
      currentValues.accountName !== initialValues.accountName ||
      currentValues.bankName !== initialValues.bankName ||
      currentValues.accountNo !== initialValues.accountNo
    : Boolean(
        currentValues.name ||
          currentValues.contactName ||
          currentValues.contactPhone ||
          currentValues.accountName ||
          currentValues.bankName ||
          currentValues.accountNo,
      );

  const previewMutation = useMutation({
    mutationFn: (payload: Purchase.SupplierUpdateInput) =>
      previewSupplierSync(payload),
  });

  const saveMutation = useMutation({
    mutationFn: async (opts: {
      payload: Purchase.SupplierCreateInput;
      syncUnpaidPayments?: boolean;
      syncTargets?: Pick<Purchase.PaymentSyncTarget, 'paymentId' | 'version'>[];
    }) => {
      const base = opts.payload;
      const submission = nextSubmissionSafely(submissionRef.current, {
        ...base,
        id: supplier?.id,
        version: supplier?.version,
        syncUnpaidPayments: opts.syncUnpaidPayments ?? false,
        syncTargets: opts.syncTargets ?? [],
      });
      if (!submission)
        throw new Error(
          t(
            'purchase.randomUnavailable',
            '当前浏览器环境不支持安全随机数，无法生成幂等请求标识',
          ),
        );
      submissionRef.current = submission;
      if (!supplier) {
        return createSupplier({ ...base, requestId: submission.requestId });
      }
      return updateSupplier({
        ...base,
        id: supplier.id,
        version: supplier.version,
        syncUnpaidPayments: opts.syncUnpaidPayments,
        syncTargets: opts.syncTargets,
        requestId: submission.requestId,
      });
    },
    onSuccess: (_saved, vars) => {
      if (vars.syncUnpaidPayments) {
        message.success(
          t(
            'purchase.supplierSyncDoneSynced',
            '供应商资料已更新，已按确认同步受影响未付款单',
          ),
        );
      } else if (syncPreview?.preview.affectedPayments.length) {
        message.success(
          t(
            'purchase.supplierSyncDoneOnly',
            '仅更新供应商档案，未付款单保留原收款快照',
          ),
        );
      } else {
        message.success(t('purchase.saved', '保存成功'));
      }
      setSyncPreview(undefined);
      allowNavigation();
      onSaved();
    },
    onError: (cause) => {
      setSyncPreview(undefined);
      client.invalidateQueries({ queryKey: ['suppliers'] });
      if (isVersionConflict(cause)) {
        setError(
          t(
            'purchase.versionConflict',
            '记录已被更新，已刷新最新数据，请确认后重试',
          ),
        );
      } else {
        setError(
          errorMessage(
            cause,
            t('purchase.actionFailed', '操作失败，请稍后重试'),
          ),
        );
      }
    },
  });

  const busy = previewMutation.isPending || saveMutation.isPending;
  const { allowNavigation, close } = useDirtyClose(dirty, busy, onCancel);

  const restoreEditFocus = () => {
    const target = syncReturnFocusRef.current;
    window.setTimeout(() => {
      if (target?.isConnected) {
        target.focus({ preventScroll: true });
        return;
      }
      const primary = document.querySelector<HTMLElement>(
        '.ant-modal:not(.ant-modal-confirm) .ant-modal-footer .ant-btn-primary',
      );
      primary?.focus({ preventScroll: true });
    }, 0);
  };

  const closeSyncPreview = () => {
    if (saveMutation.isPending) return;
    setSyncPreview(undefined);
    restoreEditFocus();
  };

  const handlePrimarySave = async (values: SupplierFormValues) => {
    if (busy) return false;
    setError(undefined);
    const payload = buildPayload(values);
    const bankChanged = Boolean(
      supplier &&
        (values.accountName.trim() !== (supplier.accountName ?? '') ||
          values.bankName.trim() !== (supplier.bankName ?? '') ||
          values.accountNo.trim() !== (supplier.accountNo ?? '')),
    );
    if (!supplier || !bankChanged) {
      try {
        await saveMutation.mutateAsync({ payload });
      } catch {
        /* onError keeps the form open with its original values. */
      }
      return false;
    }
    try {
      const preview = await previewMutation.mutateAsync({
        ...payload,
        id: supplier.id,
        version: supplier.version,
      });
      if (
        preview.paymentAccountChanged &&
        preview.affectedPayments.length > 0
      ) {
        if (document.activeElement instanceof HTMLElement) {
          syncReturnFocusRef.current = document.activeElement;
        }
        setSyncPreview({ preview, payload });
      } else {
        try {
          await saveMutation.mutateAsync({
            payload,
            syncUnpaidPayments: false,
          });
        } catch {
          /* onError keeps the form open with its original values. */
        }
      }
    } catch (cause) {
      client.invalidateQueries({ queryKey: ['suppliers'] });
      setError(
        isVersionConflict(cause)
          ? t(
              'purchase.versionConflict',
              '记录已被更新，已刷新最新数据，请确认后重试',
            )
          : errorMessage(
              cause,
              t('purchase.actionFailed', '操作失败，请稍后重试'),
            ),
      );
    }
    return false;
  };

  const syncPaymentColumns: ProColumns<Purchase.PaymentSyncTarget>[] = [
    {
      title: t('purchase.supplierSyncColPaymentNo', '付款单号'),
      key: 'paymentNumber',
      search: false,
      render: (_, item) => (
        <>
          <strong>{item.paymentNumber || item.paymentId}</strong>
          {item.purchaseNumber && (
            <div className={styles.muted}>{item.purchaseNumber}</div>
          )}
        </>
      ),
    },
    {
      title: t('purchase.supplierSyncColStage', '付款阶段'),
      key: 'paymentStage',
      search: false,
      render: (_, item) =>
        t(
          `purchase.${stageLabelKey(item.paymentStage)}`,
          (purchaseZh as Record<string, string>)[
            stageLabelKey(item.paymentStage)
          ],
        ),
    },
    {
      title: t('purchase.payColLocked', '锁定金额（CNY）'),
      key: 'amount',
      align: 'right',
      search: false,
      render: (_, item) => cny(item.amount),
    },
    {
      title: t('purchase.supplierSyncColStatus', '当前状态'),
      key: 'status',
      search: false,
      render: (_, item) =>
        item.status ? (
          <PaymentExecutionStatusTag status={item.status} />
        ) : (
          <Tooltip
            title={t(
              'purchase.supplierSyncStatusUnavailable',
              '未返回当前状态',
            )}
          >
            <span className={styles.muted}>—</span>
          </Tooltip>
        ),
    },
    {
      title: t('purchase.supplierSyncColBank', '当前收款资料'),
      key: 'bank',
      search: false,
      render: (_, item) => (
        <>
          <div className={supStyles.cellPrimary}>{item.accountName || '—'}</div>
          <div className={supStyles.cellSecondary}>
            {item.bankName || '—'} ·{' '}
            <span className={supStyles.monoAccount}>
              {item.accountNo || '—'}
            </span>
          </div>
        </>
      ),
    },
  ];

  return (
    <>
      <ModalForm<SupplierFormValues>
        form={form}
        open
        width="min(880px, calc(100vw - 32px))"
        title={
          supplier
            ? t('purchase.editSupplier', '编辑供应商')
            : t('purchase.newSupplier', '新增供应商')
        }
        initialValues={initialValues}
        loading={busy}
        disabled={busy}
        autoFocusFirstInput
        onFinish={handlePrimarySave}
        modalProps={{
          destroyOnHidden: true,
          centered: true,
          keyboard: !syncPreview,
          className: supStyles.formModal,
          onCancel: close,
          okText: t('purchase.save', '保存'),
          cancelText: t('purchase.cancel', '取消'),
        }}
        submitter={{ resetButtonProps: { disabled: busy } }}
      >
        <div className={styles.stack} inert={busy}>
          <div className={`${styles.groupHint} !mb-0`}>
            {supplier
              ? t(
                  'purchase.supplierEditHint',
                  '修改供应商收款户名、银行或收款账号时，如存在已生成且未实付的有效付款单，将先展示原／新资料及受影响单据，再选择是否同步。仅修改联系人、电话不触发确认。',
                )
              : t(
                  'purchase.supplierNewHint',
                  '建档必须填写供应商名称、收款户名、银行及收款账号；账号按文本保留前导零，不新增同名或同账号去重规则。',
                )}
          </div>
          <div className={`${styles.fields} !mt-0`}>
            <ProFormText
              name="name"
              label={t('purchase.supplierName', '供应商名称')}
              fieldProps={{ maxLength: 128 }}
              rules={requiredRule(
                t('purchase.supplierNameRequired', '请输入供应商名称'),
              )}
            />
            <ProFormText
              name="contactName"
              label={t('purchase.contactName', '联系人')}
              fieldProps={{ maxLength: 64 }}
            />
            <ProFormText
              name="contactPhone"
              label={t('purchase.contactPhone', '电话')}
              fieldProps={{ maxLength: 64 }}
            />
            <ProFormText
              name="accountName"
              label={t('purchase.accountName', '收款户名')}
              fieldProps={{ maxLength: 256 }}
              rules={requiredRule(
                t('purchase.accountNameRequired', '请输入收款户名'),
              )}
            />
            <ProFormText
              name="bankName"
              label={t('purchase.bankName', '银行')}
              fieldProps={{ maxLength: 128 }}
              rules={requiredRule(
                t('purchase.bankNameRequired', '请输入开户银行'),
              )}
            />
            <ProFormText
              name="accountNo"
              label={t('purchase.accountNo', '收款账号')}
              fieldProps={{
                maxLength: 128,
                className: supStyles.monoAccount,
              }}
              rules={requiredRule(
                t('purchase.accountNoRequired', '请输入收款账号'),
              )}
            />
          </div>
          {supplier && (
            <dl className={supStyles.editMetaGrid}>
              <div>
                <dt>{t('purchase.supplierCurrentStatus', '当前状态')}</dt>
                <dd>
                  <SupplierStatusTag status={supplier.status} />
                </dd>
              </div>
              <div>
                <dt>{t('purchase.supplierBankChangeLabel', '收款资料变更')}</dt>
                <dd>
                  {t(
                    'purchase.supplierBankChangeHint',
                    '如有已生成且未实付的有效付款单，保存前将二次确认是否同步',
                  )}
                </dd>
              </div>
            </dl>
          )}
          {error && <Alert showIcon type="error" title={error} />}
        </div>
      </ModalForm>

      {syncPreview && (
        <Modal
          open
          centered
          destroyOnHidden
          className={supStyles.syncModal}
          width="min(820px, calc(100vw - 32px))"
          title={
            <div>
              <div>
                {t('purchase.supplierSyncTitle', '确认是否同步未付款单')}
              </div>
              <p className={supStyles.syncSubtitle}>
                {t(
                  'purchase.supplierSyncSubtitle',
                  '供应商 {name} 的收款资料已变更，保存前请确认是否同步到尚未实付的有效付款单。',
                  { name: supplier?.name ?? '' },
                )}
              </p>
            </div>
          }
          onCancel={closeSyncPreview}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                disabled={saveMutation.isPending}
                onClick={closeSyncPreview}
              >
                {t('purchase.cancel', '取消')}
              </Button>
              <Button
                disabled={saveMutation.isPending}
                loading={
                  saveMutation.isPending &&
                  !saveMutation.variables?.syncUnpaidPayments
                }
                onClick={() =>
                  saveMutation.mutate({
                    payload: syncPreview.payload,
                    syncUnpaidPayments: false,
                  })
                }
              >
                {t('purchase.supplierSyncOnlyProfile', '仅修改供应商档案')}
              </Button>
              <Button
                type="primary"
                disabled={saveMutation.isPending}
                loading={
                  saveMutation.isPending &&
                  Boolean(saveMutation.variables?.syncUnpaidPayments)
                }
                onClick={() =>
                  saveMutation.mutate({
                    payload: syncPreview.payload,
                    syncUnpaidPayments: true,
                    syncTargets: syncPreview.preview.affectedPayments.map(
                      (item) => ({
                        paymentId: item.paymentId,
                        version: item.version,
                      }),
                    ),
                  })
                }
              >
                {t('purchase.supplierSyncApply', '同步修改未付款单')}
              </Button>
            </div>
          }
        >
          <div className={supStyles.syncDiffGrid}>
            <div className={supStyles.syncDiffCard}>
              <span>{t('purchase.supplierSyncOld', '原收款资料')}</span>
              <strong>{syncPreview.preview.oldAccountName || '—'}</strong>
              <small>
                {syncPreview.preview.oldBankName || '—'} ·{' '}
                <span className={supStyles.monoAccount}>
                  {syncPreview.preview.oldAccountNo || '—'}
                </span>
              </small>
            </div>
            <div
              className={`${supStyles.syncDiffCard} ${supStyles.syncDiffCardNew}`}
            >
              <span>{t('purchase.supplierSyncNew', '新收款资料')}</span>
              <strong>{syncPreview.preview.newAccountName || '—'}</strong>
              <small>
                {syncPreview.preview.newBankName || '—'} ·{' '}
                <span className={supStyles.monoAccount}>
                  {syncPreview.preview.newAccountNo || '—'}
                </span>
              </small>
            </div>
          </div>

          <div className={supStyles.syncNote}>
            {t(
              'purchase.supplierSyncNotice',
              '同步仅更新下列未付款单的收款户名、银行与账号快照，不改变金额、阶段、进度、核销关系或已付历史；已支付、部分已支付、结果待核对及已作废付款单不在同步范围内。',
            )}
          </div>

          <ProTable<Purchase.PaymentSyncTarget>
            rowKey={(item) => String(item.paymentId)}
            columns={syncPaymentColumns}
            dataSource={syncPreview.preview.affectedPayments}
            search={false}
            options={false}
            dateFormatter="string"
            pagination={false}
            toolBarRender={false}
            cardProps={false}
            scroll={{ x: 680 }}
          />
        </Modal>
      )}
    </>
  );
}
