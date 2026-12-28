import { Form, Input, Select } from 'antd';
import { useI18n } from '@/hooks/useI18n';
import { cny } from '../shared';
import { OpeningFormItems } from './OpeningFields';

export function AccountFormFields({
  created,
  showOpening,
  account,
  canBalance,
}: {
  created: boolean;
  showOpening: boolean;
  account?: Finance.CompanyAccount;
  canBalance: boolean;
}) {
  const t = useI18n();
  return (
    <>
      <Form.Item
        label={t('finance.companyAccountName', '账户名称')}
        name="title"
        rules={[
          {
            required: true,
            message: t('finance.required', '此项为必填项'),
          },
          {
            max: 128,
            message: t('finance.tooLong', '文本超出允许长度'),
          },
        ]}
      >
        <Input maxLength={128} disabled={Boolean(created)} />
      </Form.Item>
      <Form.Item
        label={t('finance.accountNo', '账号')}
        name="accountNo"
        rules={[
          {
            required: true,
            message: t('finance.required', '此项为必填项'),
          },
          {
            max: 64,
            message: t('finance.tooLong', '文本超出允许长度'),
          },
        ]}
      >
        <Input
          maxLength={64}
          className="font-mono"
          disabled={Boolean(created)}
        />
      </Form.Item>
      <Form.Item
        label={t('finance.accountName', '户名')}
        name="accountName"
        rules={[
          {
            required: true,
            message: t('finance.required', '此项为必填项'),
          },
          {
            max: 128,
            message: t('finance.tooLong', '文本超出允许长度'),
          },
        ]}
      >
        <Input maxLength={128} disabled={Boolean(created)} />
      </Form.Item>
      <Form.Item label={t('finance.currency', '币种')}>
        <Input value="CNY" disabled />
      </Form.Item>
      <Form.Item
        label={t('finance.bankName', '银行')}
        name="bankName"
        rules={[
          {
            required: true,
            message: t('finance.required', '此项为必填项'),
          },
          {
            max: 128,
            message: t('finance.tooLong', '文本超出允许长度'),
          },
        ]}
      >
        <Input maxLength={128} disabled={Boolean(created)} />
      </Form.Item>
      <Form.Item
        label={t('finance.bankCode', '银行代码')}
        name="bankCode"
        rules={[
          {
            max: 32,
            message: t('finance.tooLong', '文本超出允许长度'),
          },
        ]}
      >
        <Input
          maxLength={32}
          className="font-mono"
          disabled={Boolean(created)}
        />
      </Form.Item>
      <Form.Item
        label={t('finance.branchName', '分行')}
        name="branchName"
        rules={[
          {
            max: 128,
            message: t('finance.tooLong', '文本超出允许长度'),
          },
        ]}
      >
        <Input maxLength={128} disabled={Boolean(created)} />
      </Form.Item>
      <Form.Item
        label={t('finance.purpose', '用途')}
        name="purpose"
        rules={[
          {
            required: true,
            message: t('finance.required', '此项为必填项'),
          },
        ]}
      >
        <Select
          disabled={Boolean(created)}
          options={[
            {
              value: 'RECEIPT',
              label: t('finance.purposeReceipt', '仅收款'),
            },
            {
              value: 'PAYMENT',
              label: t('finance.purposePayment', '仅付款'),
            },
            {
              value: 'BOTH',
              label: t('finance.purposeBoth', '收支两用'),
            },
          ]}
        />
      </Form.Item>
      <Form.Item
        className="col-span-2"
        label={t('finance.remark', '备注')}
        name="remark"
        rules={[
          {
            max: 1024,
            message: t('finance.tooLong', '文本超出允许长度'),
          },
        ]}
      >
        <Input.TextArea rows={2} maxLength={1024} disabled={Boolean(created)} />
      </Form.Item>
      {showOpening && <OpeningFormItems remarkName="openingRemark" />}
      {account?.opened && canBalance && (
        <Form.Item
          label={t(
            'finance.confirmedOpeningBalance',
            '已确认期初余额（只读）（CNY）',
          )}
        >
          <Input
            value={cny(account.openingBalance)}
            readOnly
            aria-label={t(
              'finance.confirmedOpeningBalance',
              '已确认期初余额（只读）（CNY）',
            )}
          />
        </Form.Item>
      )}
    </>
  );
}
