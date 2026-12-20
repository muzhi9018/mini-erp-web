import { Form, Input, Select } from 'antd';
import { cny, useFinanceText } from '../shared';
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
  const f = useFinanceText();
  return (
    <>
      <Form.Item
        label={f('companyAccountName')}
        name="title"
        rules={[
          { required: true, message: f('required') },
          { max: 128, message: f('tooLong') },
        ]}
      >
        <Input maxLength={128} disabled={Boolean(created)} />
      </Form.Item>
      <Form.Item
        label={f('accountNo')}
        name="accountNo"
        rules={[
          { required: true, message: f('required') },
          { max: 64, message: f('tooLong') },
        ]}
      >
        <Input
          maxLength={64}
          className="font-mono"
          disabled={Boolean(created)}
        />
      </Form.Item>
      <Form.Item
        label={f('accountName')}
        name="accountName"
        rules={[
          { required: true, message: f('required') },
          { max: 128, message: f('tooLong') },
        ]}
      >
        <Input maxLength={128} disabled={Boolean(created)} />
      </Form.Item>
      <Form.Item label={f('currency')}>
        <Input value="CNY" disabled />
      </Form.Item>
      <Form.Item
        label={f('bankName')}
        name="bankName"
        rules={[
          { required: true, message: f('required') },
          { max: 128, message: f('tooLong') },
        ]}
      >
        <Input maxLength={128} disabled={Boolean(created)} />
      </Form.Item>
      <Form.Item
        label={f('bankCode')}
        name="bankCode"
        rules={[{ max: 32, message: f('tooLong') }]}
      >
        <Input
          maxLength={32}
          className="font-mono"
          disabled={Boolean(created)}
        />
      </Form.Item>
      <Form.Item
        label={f('branchName')}
        name="branchName"
        rules={[{ max: 128, message: f('tooLong') }]}
      >
        <Input maxLength={128} disabled={Boolean(created)} />
      </Form.Item>
      <Form.Item
        label={f('purpose')}
        name="purpose"
        rules={[{ required: true, message: f('required') }]}
      >
        <Select
          disabled={Boolean(created)}
          options={[
            { value: 'RECEIPT', label: f('purposeReceipt') },
            { value: 'PAYMENT', label: f('purposePayment') },
            { value: 'BOTH', label: f('purposeBoth') },
          ]}
        />
      </Form.Item>
      <Form.Item
        className="col-span-2"
        label={f('remark')}
        name="remark"
        rules={[{ max: 1024, message: f('tooLong') }]}
      >
        <Input.TextArea rows={2} maxLength={1024} disabled={Boolean(created)} />
      </Form.Item>
      {showOpening && <OpeningFormItems remarkName="openingRemark" />}
      {account?.opened && canBalance && (
        <Form.Item label={f('confirmedOpeningBalance')}>
          <Input
            value={cny(account.openingBalance)}
            readOnly
            aria-label={f('confirmedOpeningBalance')}
          />
        </Form.Item>
      )}
    </>
  );
}
