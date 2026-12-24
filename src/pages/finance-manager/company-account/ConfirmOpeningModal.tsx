import { Alert, App, Button, Descriptions, Form, Modal } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useRef, useState } from 'react';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useDirtyClose } from '@/hooks/useDirtyClose';
import { useI18n } from '@/hooks/useI18n';
import { useRestoreFocus } from '@/hooks/useRestoreFocus';
import financeZh from '@/locales/zh-CN/finance';
import { getCompanyAccountDetail } from '@/services/finance/companyAccount';
import { confirmCompanyAccountOpening } from '@/services/finance/companyAccountOpening';
import { errorMessage } from '@/utils/error';
import { amountErrorKey, isUncertainError, parseAmountResult } from '../shared';
import { OpeningFormItems } from './OpeningFields';

const purposeKeys = {
  RECEIPT: 'purposeReceipt',
  PAYMENT: 'purposePayment',
  BOTH: 'purposeBoth',
} as const;

export function ConfirmOpeningModal({
  account,
  onClose,
  onSaved,
}: {
  account: Finance.CompanyAccount;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const { message } = App.useApp();
  const [form] = Form.useForm<{
    openingBalance: string;
    cutoffAt: Dayjs;
    remark?: string;
  }>();
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  useRestoreFocus();
  const { allowNavigation, close } = useDirtyClose(
    dirty || uncertain,
    submitting,
    onClose,
  );
  const submit = async () => {
    if (inFlight.current || submitting) return;
    let values: {
      openingBalance: string;
      cutoffAt: Dayjs;
      remark?: string;
    };
    try {
      values = await form.validateFields();
    } catch {
      return;
    }
    const parsedOpening = parseAmountResult(values.openingBalance, {
      allowZero: true,
    });
    if (parsedOpening.value === undefined) {
      setError(
        t(
          `finance.${amountErrorKey(parsedOpening.reason, 'amountNonNegative')}`,
          (financeZh as Record<string, string>)[
            amountErrorKey(parsedOpening.reason, 'amountNonNegative')
          ],
        ),
      );
      return;
    }
    inFlight.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      await confirmCompanyAccountOpening({
        accountId: account.id,
        cutoffAt: values.cutoffAt.toISOString(),
        openingBalance: parsedOpening.value,
        remark: values.remark?.trim() || null,
      });
      message.success(t('finance.accountOpened', '公司账户已启账。'));
      allowNavigation();
      onSaved();
      onClose();
    } catch (cause) {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
      if (isUncertainError(cause)) setUncertain(true);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };
  const verifyOpening = async () => {
    try {
      const latest = await getCompanyAccountDetail(account.id);
      if (latest.opened) {
        message.success(t('finance.accountOpened', '公司账户已启账。'));
        setUncertain(false);
        allowNavigation();
        onSaved();
        onClose();
      } else {
        setUncertain(false);
        message.info(
          t(
            'finance.openingNotApplied',
            '账户仍未启账，可核对后重新确认期初。',
          ),
        );
      }
    } catch (cause) {
      setError(
        errorMessage(cause, t('finance.actionFailed', '操作失败，请重试。')),
      );
    }
  };
  return (
    <Modal
      open
      width={560}
      title={t('finance.confirmOpeningForAccount', '确认账户期初')}
      onCancel={close}
      onOk={() => void submit()}
      okText={t('finance.confirmOpening', '确认期初')}
      cancelText={t('finance.cancel', '取消')}
      confirmLoading={submitting}
      okButtonProps={{ disabled: uncertain }}
      cancelButtonProps={{ disabled: submitting }}
      styles={{
        body: { maxHeight: 'calc(100dvh - 180px)', overflowY: 'auto' },
      }}
    >
      <div className={styles.stack}>
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'finance.confirmOpeningReviewHint',
            '请核对账户资料、期初余额与启账截止时点；确认后只能通过期初调整留痕更正。',
          )}
        </div>
        <Descriptions
          bordered
          size="small"
          column={{ xs: 1, md: 2 }}
          items={[
            {
              key: 'title',
              label: t('finance.companyAccountName', '账户名称'),
              children: account.title,
            },
            {
              key: 'accountNo',
              label: t('finance.accountNo', '账号'),
              children: <span className="font-mono">{account.accountNo}</span>,
            },
            {
              key: 'accountName',
              label: t('finance.accountName', '户名'),
              children: account.accountName,
            },
            {
              key: 'bank',
              label: t('finance.bankName', '银行'),
              children: `${account.bankName}${
                account.branchName ? ` · ${account.branchName}` : ''
              }`,
            },
            {
              key: 'purpose',
              label: t('finance.purpose', '用途'),
              children: t(
                `finance.${purposeKeys[account.purpose] ?? 'purposeBoth'}`,
                (financeZh as Record<string, string>)[
                  purposeKeys[account.purpose] ?? 'purposeBoth'
                ],
              ),
            },
            {
              key: 'status',
              label: t('finance.status', '状态'),
              children:
                account.status === 'ENABLED'
                  ? t('finance.enabled', '启用')
                  : t('finance.disabled', '停用'),
            },
            {
              key: 'currency',
              label: t('finance.currency', '币种'),
              children: 'CNY',
            },
            {
              key: 'opened',
              label: t('finance.opened', '已启账'),
              children: t('finance.notOpened', '尚未启账'),
            },
          ]}
        />
        <div className={`${styles.groupHint} !mb-0`} role="note">
          {t(
            'finance.openingZeroHint',
            '未启账与已启账期初余额为零不同；未启账账户不能参与收付。',
          )}
        </div>
        {uncertain && (
          <Alert
            showIcon
            type="warning"
            title={t(
              'finance.confirmOpeningUncertain',
              '确认结果不确定，请重新读取账户核对是否已启账；不会自动重复确认。',
            )}
            action={
              <Button onClick={() => void verifyOpening()}>
                {t('finance.verifyOriginalResult', '核对原结果')}
              </Button>
            }
          />
        )}
        {error && <Alert showIcon type="error" title={error} />}
        <Form
          form={form}
          layout="vertical"
          className={styles.fields}
          disabled={submitting || uncertain}
          initialValues={{
            openingBalance: '0',
            cutoffAt: dayjs().subtract(1, 'minute'),
          }}
          onValuesChange={() => setDirty(true)}
        >
          <OpeningFormItems />
        </Form>
      </div>
    </Modal>
  );
}
