import { useMutation, useQuery } from '@tanstack/react-query';
import { history, useAccess, useModel, useSearchParams } from '@umijs/max';
import { Alert, App, Button, Input, Select, Space } from 'antd';
import { useEffect, useRef, useState } from 'react';
import WorkspacePage from '@/components/WorkspacePage';
import { useI18n } from '@/hooks/useI18n';
import { useUnsavedChanges } from '@/hooks/useUnsavedChanges';
import { getQuotation } from '@/services/sales/quotation';
import { createOrder, getOrderOwnership } from '@/services/sales/salesOrder';
import { createUuidV4 } from '@/utils/uuid';
import { useStyles } from '../../shared/style';
import {
  currencySymbol,
  errorMessage,
  Field,
  money,
  Panel,
  QueryStatus,
} from '../../shared/ui';
import {
  type DiscountInput,
  foldToRate,
  fromDiscount,
  invoiceTotals,
  lineError,
  noDiscount,
  type OrderRow,
  orderTotals,
  rateToFold,
  summarizeOrderAmounts,
  switchSku,
  toDiscountPayload,
  toOrderForm,
} from '../model';
import SkuPicker from '../SkuPicker';
import { orderDetailPath, orderPath } from '../shared';
import { useOrderStyles } from '../style';
import {
  CompactDiscountControl,
  formatDiscountError,
  GoodsEditor,
} from './GoodsEditor';

type Draft = {
  customerName: string;
  contactName: string;
  contactPhone: string;
  shippingRecipient: string;
  shippingPhone: string;
  shippingAddress: string;
  remark: string;
  currency: Sales.Currency;
  paymentMethod: Sales.PaymentMethod;
  invoiceType: Sales.InvoiceType;
  taxRate: string;
  taxAmount: string;
  discount: DiscountInput;
  rows: OrderRow[];
};

const emptyDraft: Draft = {
  customerName: '',
  contactName: '',
  contactPhone: '',
  shippingRecipient: '',
  shippingPhone: '',
  shippingAddress: '',
  remark: '',
  currency: 'TWD',
  paymentMethod: 'DEPOSIT_BALANCE',
  invoiceType: 'NONE',
  taxRate: '',
  taxAmount: '',
  discount: noDiscount,
  rows: [],
};

let rowKey = 0;
function skuRow(
  product: Sales.OrderSkuOption,
  currency: Sales.Currency,
): OrderRow {
  return switchSku(
    {
      key: String(++rowKey),
      source: 'SKU',
      productName: '',
      quantityScale: 0,
      quantity: '1',
      unitPrice: '',
      discount: noDiscount,
      remark: '',
    },
    product,
    currency,
  );
}

function manualRow(): OrderRow {
  return {
    key: String(++rowKey),
    source: 'MANUAL',
    productName: '',
    specification: '',
    unitName: '',
    quantityScale: 6,
    quantity: '1',
    unitPrice: '',
    discount: noDiscount,
    remark: '',
  };
}

export default function CreateOrder() {
  const t = useI18n();
  const { styles } = useStyles();
  const { styles: orderStyles } = useOrderStyles();
  const { initialState } = useModel('@@initialState');
  const { hasPermission } = useAccess();
  const { message, modal } = App.useApp();
  const canCreate =
    initialState?.currentUser?.roleCode?.toUpperCase() === 'SALES' &&
    hasPermission('sales-manager:sales-order:create');
  const [searchParams] = useSearchParams();
  const quotationId = searchParams.get('quotationId') ?? undefined;
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [dirty, setDirty] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [picking, setPicking] = useState(false);
  const pickerTrigger = useRef<HTMLElement>(null);
  const pickerHeader = useRef<HTMLButtonElement>(null);
  const submitting = useRef(false);
  useEffect(() => {
    if (!picking && pickerTrigger.current) {
      const trigger = pickerTrigger.current?.isConnected
        ? pickerTrigger.current
        : pickerHeader.current;
      trigger?.focus();
    }
  }, [picking]);
  const [error, setError] = useState<string>();
  const [uncertain, setUncertain] = useState(false);
  const submitted = useRef<Sales.OrderForm | undefined>(undefined);
  const ownership = useQuery({
    queryKey: ['order-ownership'],
    queryFn: getOrderOwnership,
    enabled: canCreate,
    retry: false,
  });
  const initialized = useRef<string | undefined>(undefined);
  const quoteQuery = useQuery({
    queryKey: ['order-quotation', quotationId],
    queryFn: () => getQuotation(quotationId as string),
    enabled: Boolean(quotationId) && canCreate,
    retry: false,
    gcTime: 0,
  });
  const quote = quoteQuery.data;
  useEffect(() => {
    if (!quote || initialized.current === String(quote.id)) return;
    initialized.current = String(quote.id);
    setDraft((current) => ({
      ...current,
      currency: quote.currency,
      customerName: quote.customerName ?? '',
      contactName: quote.contactName ?? '',
      contactPhone: quote.contactPhone ?? '',
      shippingRecipient: quote.contactName ?? '',
      shippingPhone: quote.contactPhone ?? '',
      shippingAddress: quote.shippingAddress ?? '',
      remark: quote.remark ?? '',
    }));
  }, [quote]);
  const mutation = useMutation({
    mutationFn: createOrder,
    retry: false,
    onSettled: () => {
      submitting.current = false;
    },
    onSuccess: (order) => {
      allowNavigation();
      message.success(t('order.orderCreated', '订单创建成功。'));
      history.replace(orderDetailPath(order.id));
    },
    onError: (cause) => {
      setError(
        errorMessage(cause, t('order.saveFailed', '保存失败，请重试。')),
      );
      const unknown =
        !(cause instanceof Error) || cause.name !== 'BusinessError';
      setUncertain(unknown);
      if (!unknown && quotationId) void quoteQuery.refetch();
    },
  });
  const allowNavigation = useUnsavedChanges(
    dirty || mutation.isPending || uncertain,
    undefined,
    mutation.isPending,
  );
  const update = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setDirty(true);
    setError(undefined);
  };
  const updateRow = (index: number, patch: Partial<OrderRow>) => {
    setDraft((current) => ({
      ...current,
      rows: current.rows.map((row, position) =>
        position === index ? { ...row, ...patch } : row,
      ),
    }));
    setDirty(true);
    setError(undefined);
  };
  const directTotals = orderTotals(
    draft.rows,
    draft.invoiceType,
    draft.taxRate,
    draft.taxAmount,
    draft.discount,
  );
  const quoteBreakdown = quote ? summarizeOrderAmounts(quote) : undefined;
  const quoteTotals =
    quote && quoteBreakdown
      ? invoiceTotals(
          quoteBreakdown.sale,
          draft.invoiceType,
          draft.taxRate,
          draft.taxAmount,
        )
      : undefined;
  const totals = quote ? quoteTotals : directTotals;
  const saleReady = quote
    ? true
    : draft.rows.length > 0 && directTotals.sale !== undefined;
  const amount = (value?: string) =>
    saleReady ? money(value, draft.currency) : '—';
  const orderDiscountErrorText = quote
    ? undefined
    : formatDiscountError(
        directTotals.orderDiscountError,
        directTotals.subtotal,
        draft.currency,
        t,
      );
  const taxErrorText =
    draft.invoiceType === 'TAX_RATE' &&
    (submitAttempted || draft.taxRate !== '') &&
    !totals?.taxValid
      ? t('order.taxRateInvalid', '税点须为 0～100，最多两位小数。')
      : draft.invoiceType === 'TAX_AMOUNT' &&
          (submitAttempted || draft.taxAmount !== '') &&
          !totals?.taxValid
        ? t('order.taxAmountInvalid', '税额须非负，最多两位小数。')
        : undefined;
  const directOrderDiscountTag = (() => {
    if (draft.discount.mode === 'fold') {
      const rate = foldToRate(draft.discount.value.trim());
      return rate !== undefined
        ? t('order.foldShort', '{value} 折', { value: rateToFold(rate) })
        : undefined;
    }
    if (
      draft.discount.mode === 'fixed' &&
      !directTotals.orderDiscountError &&
      draft.discount.value.trim()
    ) {
      return money(draft.discount.value.trim(), draft.currency);
    }
    return undefined;
  })();
  const quoteOrderDiscountTag = quoteBreakdown
    ? quoteBreakdown.discountRate != null
      ? t('order.foldShort', '{value} 折', {
          value: rateToFold(String(quoteBreakdown.discountRate)),
        })
      : quoteBreakdown.discountedAmount != null
        ? money(quoteBreakdown.discountedAmount, draft.currency)
        : undefined
    : undefined;
  const summaryHasDiscount = quote
    ? Boolean(quoteBreakdown?.hasDiscount)
    : directTotals.hasDiscount;
  const summaryOriginal = quote
    ? quoteBreakdown?.original
    : directTotals.original;
  const summaryLineDiscount = quote
    ? quoteBreakdown?.lineDiscount
    : directTotals.lineDiscount;
  const summaryHasLineDiscount = quote
    ? Boolean(quoteBreakdown?.hasLineDiscount)
    : Boolean(
        directTotals.lineDiscount && directTotals.lineDiscount !== '0.00',
      );
  const summarySubtotal = quote
    ? quoteBreakdown?.subtotal
    : directTotals.subtotal;
  const summaryOrderDiscount = quote
    ? quoteBreakdown?.orderDiscount
    : directTotals.orderDiscount;
  const summaryHasOrderDiscount = quote
    ? Boolean(quoteBreakdown?.hasOrderDiscount)
    : Boolean(
        directTotals.orderDiscount && directTotals.orderDiscount !== '0.00',
      );
  const summaryOrderDiscountTag = quote
    ? quoteOrderDiscountTag
    : directOrderDiscountTag;
  const changeCurrency = (next: Sales.Currency) => {
    if (next === draft.currency) return;
    if (!draft.rows.length) {
      update({ currency: next });
      return;
    }
    modal.confirm({
      centered: true,
      width: 416,
      maskClosable: false,
      autoFocusButton: 'cancel',
      title: t('order.currencyConfirm', '变更整单币种？'),
      content: t(
        'order.currencyConfirmHint',
        '所有行单价及固定优惠后金额均不会自动换汇，请逐项核对成交单价与优惠后再提交。',
      ),
      okText: t('order.confirmChangeCurrency', '确认变更'),
      cancelText: t('order.cancel', '取消'),
      onOk: () =>
        update({
          currency: next,
          rows: draft.rows.map((row) => ({
            ...row,
            unitPrice: '',
            priceEdited: false,
          })),
        }),
    });
  };
  const changeInvoice = (next: Sales.InvoiceType) => {
    if (next === draft.invoiceType) return;
    const apply = () => {
      setSubmitAttempted(false);
      update({ invoiceType: next, taxRate: '', taxAmount: '' });
    };
    if (draft.taxRate !== '' || draft.taxAmount !== '') {
      modal.confirm({
        centered: true,
        width: 416,
        maskClosable: false,
        autoFocusButton: 'cancel',
        title: t('order.invoiceChangeConfirm', '清除原计税输入？'),
        content: t(
          'order.invoiceChangeHint',
          '切换计税方式或关闭开票将清除税金点与税额，取消则保留。',
        ),
        okText: t('order.confirmClearTax', '确认清除'),
        cancelText: t('order.cancel', '取消'),
        onOk: apply,
      });
    } else apply();
  };
  const submit = () => {
    if (submitting.current || mutation.isPending) return;
    if (uncertain && submitted.current) {
      submitting.current = true;
      mutation.mutate(submitted.current);
      return;
    }
    if (!ownership.data || ownership.isError) return;
    setSubmitAttempted(true);
    const customerName = draft.customerName.trim();
    if (!quote) {
      if (!draft.rows.length) {
        setError(t('order.goodsRequired', '请至少添加一项商品。'));
        return;
      }
      for (let index = 0; index < draft.rows.length; index++) {
        const invalid = lineError(draft.rows[index]);
        if (invalid) {
          setError(
            invalid === 'name'
              ? t('order.manualNameRequired', '第 {line} 行请填写商品名称。', {
                  line: index + 1,
                })
              : invalid === 'price'
                ? t('order.priceRequired', '请填写本单成交价', {
                    line: index + 1,
                  })
                : invalid === 'precision'
                  ? t(
                      'order.decimalPrecisionInvalid',
                      '第 {line} 行数量或单价无法精确提交，请减少整数或小数位数。',
                      { line: index + 1 },
                    )
                  : t(
                      'order.quantityInvalid',
                      '第 {line} 行数量须大于 0，且不超过商品数量精度。',
                      { line: index + 1 },
                    ),
          );
          return;
        }
        if (directTotals.lines[index]?.error) {
          setError(
            t(
              'order.lineDiscountInvalid',
              '第 {line} 行优惠无效或超出范围，请核对。',
              { line: index + 1 },
            ),
          );
          return;
        }
      }
      if (directTotals.orderDiscountError) {
        setError(
          t('order.orderDiscountInvalid', '整单优惠无效或超出范围，请核对。'),
        );
        return;
      }
      if (!directTotals.valid) {
        setError(
          t(
            'order.totalsInvalid',
            '订单金额或税金无效、超出范围或精度，请核对。',
          ),
        );
        return;
      }
    } else if (!quoteTotals?.valid) {
      setError(
        t(
          'order.totalsInvalid',
          '订单金额或税金无效、超出范围或精度，请核对。',
        ),
      );
      return;
    }
    let requestId: string;
    try {
      requestId = createUuidV4();
    } catch {
      setError(
        t(
          'order.secureRandomUnavailable',
          '当前环境缺少安全随机数能力，无法生成提交标识；请使用 HTTPS 或支持安全随机数的浏览器后重试。',
        ),
      );
      return;
    }
    const form: Sales.OrderForm = {
      requestId,
      ...(quote
        ? { quotationId: quote.id, quotationVersion: quote.version }
        : {
            currency: draft.currency,
            ...toDiscountPayload(draft.discount),
            items: toOrderForm(draft.rows),
          }),
      paymentMethod: draft.paymentMethod,
      invoiceType: draft.invoiceType,
      ...(draft.invoiceType === 'TAX_RATE'
        ? { taxRate: Number(draft.taxRate) }
        : draft.invoiceType === 'TAX_AMOUNT'
          ? { taxAmount: Number(draft.taxAmount) }
          : {}),
      customerName,
      contactName: draft.contactName.trim(),
      contactPhone: draft.contactPhone.trim(),
      shippingRecipient: draft.shippingRecipient.trim() || null,
      shippingPhone: draft.shippingPhone.trim() || null,
      shippingAddress: draft.shippingAddress.trim(),
      remark: draft.remark.trim(),
    };
    const commit = () => {
      if (submitting.current || mutation.isPending) return;
      submitting.current = true;
      submitted.current = form;
      mutation.mutate(form);
    };
    if (totals?.sale === '0.00') {
      modal.confirm({
        centered: true,
        width: 416,
        maskClosable: false,
        autoFocusButton: 'cancel',
        title: t('order.zeroSaleConfirm', '核对零价订单'),
        content: t(
          'order.zeroSaleConfirmHint',
          '当前订单总售价为 0，零应收将直接进入待完结；确认继续创建？',
        ),
        okText: t('order.confirmCreateOrder', '确认创建'),
        cancelText: t('order.cancel', '取消'),
        onOk: commit,
      });
      return;
    }
    commit();
  };
  const quotePending = Boolean(quotationId) && quoteQuery.isPending;
  const blocked =
    quotePending || Boolean(quoteQuery.error) || Boolean(quote?.orderGenerated);
  if (!canCreate)
    return (
      <WorkspacePage
        title={t('order.newOrder', '新建订单')}
        subtitle={t(
          'order.newOrderIntro',
          '选择已有商品，或手动填写商品信息，也可以搭配使用；支持商品行优惠与整单优惠。',
        )}
        actions={
          <Button onClick={() => history.push(orderPath)}>
            {t('order.back', '返回列表')}
          </Button>
        }
      >
        <Alert
          showIcon
          type="warning"
          title={t('order.noCreatePermission', '当前账号没有销售建单资格')}
          description={t(
            'order.noCreatePermissionHint',
            '只有绑定启用销售档案的销售员可以创建订单；如需建单，请联系管理员核对账号与销售档案。',
          )}
        />
      </WorkspacePage>
    );
  return (
    <WorkspacePage
      title={t('order.newOrder', '新建订单')}
      subtitle={
        quote
          ? t(
              'order.quotationIntro',
              '报价 {number} · 保留原快照、数量、单价及两级优惠。',
              { number: quote.quoteNumber },
            )
          : t(
              'order.newOrderIntro',
              '选择已有商品，或手动填写商品信息，也可以搭配使用；支持商品行优惠与整单优惠。',
            )
      }
      actions={
        <>
          <Button onClick={() => history.push(orderPath)}>
            {t('order.cancel', '取消')}
          </Button>
          <Button
            type="primary"
            loading={mutation.isPending}
            disabled={
              !uncertain &&
              (blocked || ownership.isPending || ownership.isError)
            }
            onClick={submit}
          >
            {uncertain
              ? t('order.retrySubmission', '重试并核对提交结果')
              : t('order.createOrder', '创建订单')}
          </Button>
        </>
      }
    >
      {uncertain && (
        <Alert
          className="mb-4"
          showIcon
          type="warning"
          title={t(
            'order.submissionUncertain',
            '提交结果尚未确认，输入已保留并锁定。重试会核对同一次提交，不重复生成单据。',
          )}
        />
      )}
      {quotePending ? (
        <QueryStatus pending />
      ) : quoteQuery.error ? (
        <Alert
          showIcon
          type="error"
          title={errorMessage(
            quoteQuery.error,
            t('order.quotationMissing', '报价不存在或无权读取。'),
          )}
          action={
            <Button onClick={() => history.push(orderPath)}>
              {t('order.back', '返回列表')}
            </Button>
          }
        />
      ) : quote?.orderGenerated ? (
        <Alert
          showIcon
          type="warning"
          title={t('order.quotationLocked', '该报价已生成订单，不能重复转单。')}
          action={
            <Button onClick={() => history.push(orderPath)}>
              {t('order.back', '返回列表')}
            </Button>
          }
        />
      ) : ownership.isPending ? (
        <QueryStatus pending />
      ) : ownership.isError || !ownership.data ? (
        <div className={styles.stack}>
          <QueryStatus
            error={ownership.error}
            retry={() => ownership.refetch()}
          />
          <div>
            <Button onClick={() => history.push(orderPath)}>
              {t('order.back', '返回列表')}
            </Button>
          </div>
        </div>
      ) : (
        <div
          className={`${styles.stack} ${orderStyles.orderEditor}`}
          inert={mutation.isPending || uncertain}
        >
          <div className={`${styles.groupHint} !mb-0`} role="note">
            {t(
              'order.draftNotice',
              '草稿尚未编号；订单流水自然扩位。客户与收货信息按需填写；正式创建时冻结当前销售及有效代理快照。',
            )}
          </div>
          <div className={orderStyles.ownershipBand}>
            <dl className={orderStyles.ownershipGrid}>
              <div>
                <dt>{t('order.salesperson', '所属销售员')}</dt>
                <dd>
                  {ownership.data
                    ? `${ownership.data.salespersonName}${
                        ownership.data.salespersonId
                          ? ` · ${ownership.data.salespersonId}`
                          : ''
                      }`
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>{t('order.creator', '实际创建账号')}</dt>
                <dd>
                  {initialState?.currentUser?.username ||
                    initialState?.currentUser?.realName ||
                    '—'}
                </dd>
              </div>
              <div>
                <dt>{t('order.agent', '下单时代理')}</dt>
                <dd>
                  {ownership.data
                    ? ownership.data.agentName
                      ? `${ownership.data.agentName}${
                          ownership.data.agentId
                            ? ` · ${ownership.data.agentId}`
                            : ''
                        }`
                      : t('order.noAgent', '无代理')
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>{t('order.ratesPreview', '本次提成比例预览')}</dt>
                <dd>
                  {ownership.data
                    ? ownership.data.agentId
                      ? t(
                          'order.ratesPreviewValue',
                          '销售 {sales}%；代理销售分配 {agentShare}%；代理公司分配 {agentProfit}',
                          {
                            sales:
                              ownership.data.salespersonCommissionRate ?? '—',
                            agentShare:
                              ownership.data.agentCommissionShareRate ?? '—',
                            agentProfit:
                              ownership.data.agentProfitShareRate ?? '—',
                          },
                        )
                      : t(
                          'order.ratesPreviewNoAgent',
                          '销售 {sales}%；代理销售分配 {notApplicable}；代理公司分配 {notApplicable}',
                          {
                            sales:
                              ownership.data.salespersonCommissionRate ?? '—',
                            notApplicable: t('order.notApplicable', '不适用'),
                          },
                        )
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>{t('order.orderSourceLabel', '订单来源')}</dt>
                <dd>
                  {quote
                    ? quote.quoteNumber
                    : t('order.sourceDirect', '直接创建')}
                </dd>
              </div>
            </dl>
          </div>
          <section className={`${styles.panel} ${styles.padded}`}>
            <h2>{t('order.customerShipping', '客户与收货')}</h2>
            <div className={orderStyles.orderFields}>
              <Field label={t('order.customerName', '客户名称')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={256}
                    value={draft.customerName}
                    onChange={(event) =>
                      update({ customerName: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('order.contactName', '客户联系人')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={64}
                    value={draft.contactName}
                    onChange={(event) =>
                      update({ contactName: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('order.contactPhone', '客户联系电话')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={64}
                    value={draft.contactPhone}
                    onChange={(event) =>
                      update({ contactPhone: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('order.quickFill', '快捷填写')}>
                {(id) => (
                  <Button
                    id={id}
                    block
                    onClick={() =>
                      update({
                        shippingRecipient: draft.contactName,
                        shippingPhone: draft.contactPhone,
                      })
                    }
                  >
                    {t('order.sameAsCustomer', '收货联系信息同客户')}
                  </Button>
                )}
              </Field>
              <Field label={t('order.recipient', '收货人')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={64}
                    value={draft.shippingRecipient}
                    onChange={(event) =>
                      update({ shippingRecipient: event.target.value })
                    }
                  />
                )}
              </Field>
              <Field label={t('order.recipientPhone', '收货电话')}>
                {(id) => (
                  <Input
                    id={id}
                    maxLength={64}
                    value={draft.shippingPhone}
                    onChange={(event) =>
                      update({ shippingPhone: event.target.value })
                    }
                  />
                )}
              </Field>
              <div className={orderStyles.orderWide}>
                <Field label={t('order.address', '收货地址')}>
                  {(id) => (
                    <Input
                      id={id}
                      maxLength={512}
                      value={draft.shippingAddress}
                      onChange={(event) =>
                        update({ shippingAddress: event.target.value })
                      }
                    />
                  )}
                </Field>
              </div>
            </div>
          </section>
          <Panel
            title={t('order.orderGoods', '订单商品')}
            hint={
              quote
                ? t(
                    'order.quotationGoodsHint',
                    '币种沿用原报价，商品与两级优惠只读。',
                  )
                : t(
                    'order.goodsHint',
                    '所有商品与收款沿用整单币种，不自动换汇；每行支持优惠折扣或优惠后金额。',
                  )
            }
            action={
              <div className="flex flex-wrap items-center gap-2">
                <span className={styles.muted}>
                  {t('order.currency', '币种')}
                </span>
                <Select
                  aria-label={t('order.currency', '币种')}
                  className="w-[118px]"
                  value={draft.currency}
                  disabled={Boolean(quote)}
                  options={(['CNY', 'TWD'] as const).map((value) => ({
                    value,
                    label: value,
                  }))}
                  onChange={changeCurrency}
                />
                {!quote && (
                  <>
                    <Button
                      ref={pickerHeader}
                      onClick={(event) => {
                        pickerTrigger.current = event.currentTarget;
                        setPicking(true);
                      }}
                    >
                      {t('order.selectProducts', '选取商品')}
                    </Button>
                    <Button
                      onClick={() =>
                        update({ rows: [...draft.rows, manualRow()] })
                      }
                    >
                      {t('order.addManual', '手动添加商品')}
                    </Button>
                  </>
                )}
              </div>
            }
          >
            {quote ? (
              <QuoteLines quote={quote} />
            ) : draft.rows.length ? (
              <GoodsEditor
                rows={draft.rows}
                currency={draft.currency}
                onUpdate={updateRow}
                onRemove={(index) =>
                  update({
                    rows: draft.rows.filter(
                      (_row, position) => position !== index,
                    ),
                  })
                }
              />
            ) : (
              <div className="px-6 py-12 text-center">
                <h3 className="font-semibold">
                  {t('order.emptyGoods', '尚未添加商品')}
                </h3>
                <p className={`${styles.muted} mt-1`}>
                  {t(
                    'order.emptyGoodsHint',
                    '从商品库选择，或手动填写本单商品信息。',
                  )}
                </p>
                <Button
                  type="primary"
                  className="mt-3"
                  onClick={(event) => {
                    pickerTrigger.current = event.currentTarget;
                    setPicking(true);
                  }}
                >
                  {t('order.selectProducts', '选取商品')}
                </Button>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-current/10 px-4 py-3">
              <span className={styles.muted}>
                {quote
                  ? t('order.itemCount', '共 {count} 项', {
                      count: quote.items.length,
                    })
                  : t('order.itemCount', '共 {count} 项', {
                      count: draft.rows.length,
                    })}
              </span>
              <strong>
                {quote
                  ? t('order.quoteTotal', '商品合计 · 整单优惠后')
                  : directTotals.hasDiscount
                    ? t(
                        'order.goodsTotalAfterDiscount',
                        '订单商品合计 · 优惠后',
                      )
                    : t('order.goodsTotal', '订单商品合计')}{' '}
                <span className={styles.money}>{amount(totals?.sale)}</span>
              </strong>
            </div>
          </Panel>
          <Panel title={t('order.paymentDiscountInvoice', '付款、优惠与开票')}>
            <div className={orderStyles.settlementLayout}>
              <div
                className={
                  quote
                    ? orderStyles.settlementFields
                    : orderStyles.settlementFieldsThreeTop
                }
              >
                <Field label={t('order.paymentMethodLabel', '付款方式')}>
                  {(id) => (
                    <Select
                      id={id}
                      value={draft.paymentMethod}
                      options={(
                        ['DEPOSIT_BALANCE', 'FULL', 'CASH_ON_DELIVERY'] as const
                      ).map((value) => ({
                        value,
                        label:
                          value === 'FULL'
                            ? t('order.fullPayment', '全款')
                            : value === 'CASH_ON_DELIVERY'
                              ? t('order.cashOnDelivery', '货到付款')
                              : t('order.depositBalance', '订金加尾款'),
                      }))}
                      onChange={(value) => update({ paymentMethod: value })}
                    />
                  )}
                </Field>
                <Field
                  label={t('order.invoiceType', '开票方式')}
                  error={taxErrorText}
                >
                  {(id) => (
                    <Space.Compact block className={orderStyles.compactControl}>
                      <Select
                        id={id}
                        style={{
                          width: draft.invoiceType === 'NONE' ? '100%' : 138,
                          flex: draft.invoiceType === 'NONE' ? 1 : '0 0 138px',
                        }}
                        popupMatchSelectWidth={false}
                        value={draft.invoiceType}
                        options={(
                          ['NONE', 'TAX_RATE', 'TAX_AMOUNT'] as const
                        ).map((value) => ({
                          value,
                          label:
                            value === 'TAX_RATE'
                              ? t('order.invoiceRate', '开票 · 按税金点')
                              : value === 'TAX_AMOUNT'
                                ? t('order.invoiceAmount', '开票 · 直接税额')
                                : t('order.invoiceNone', '不开票'),
                        }))}
                        onChange={changeInvoice}
                      />
                      {draft.invoiceType === 'TAX_RATE' && (
                        <Input
                          aria-label={t('order.taxRate', '税金点')}
                          style={{ flex: 1, minWidth: 0 }}
                          inputMode="decimal"
                          value={draft.taxRate}
                          status={taxErrorText ? 'error' : undefined}
                          suffix="%"
                          placeholder={t(
                            'order.taxRatePlaceholder',
                            '如 5（表示 5%）',
                          )}
                          onChange={(event) =>
                            update({ taxRate: event.target.value })
                          }
                        />
                      )}
                      {draft.invoiceType === 'TAX_AMOUNT' && (
                        <Input
                          aria-label={t('order.taxAmount', '税额')}
                          style={{ flex: 1, minWidth: 0 }}
                          inputMode="decimal"
                          value={draft.taxAmount}
                          status={taxErrorText ? 'error' : undefined}
                          suffix={currencySymbol(draft.currency)}
                          placeholder={t(
                            'order.taxAmountPlaceholder',
                            '请输入税额',
                          )}
                          onChange={(event) =>
                            update({ taxAmount: event.target.value })
                          }
                        />
                      )}
                    </Space.Compact>
                  )}
                </Field>
                {quote && quoteBreakdown ? (
                  <div className={orderStyles.orderWide}>
                    <Alert
                      showIcon
                      type="info"
                      title={t(
                        'order.quoteDiscountNotice',
                        '原报价整单优惠：{discount}；原总价 {original}，行优惠后 {subtotal}，最终成交 {total}。',
                        {
                          discount:
                            quoteOrderDiscountTag ??
                            t('order.discountNone', '无优惠'),
                          original: money(
                            quoteBreakdown.original,
                            draft.currency,
                          ),
                          subtotal: money(
                            quoteBreakdown.subtotal,
                            draft.currency,
                          ),
                          total: money(quoteBreakdown.sale, draft.currency),
                        },
                      )}
                    />
                  </div>
                ) : (
                  <Field
                    label={t('order.orderDiscount', '整单优惠')}
                    error={orderDiscountErrorText}
                  >
                    {(id) => (
                      <CompactDiscountControl
                        id={id}
                        value={draft.discount}
                        currency={draft.currency}
                        valueLabel={t('order.orderDiscountValue', '整单优惠值')}
                        error={orderDiscountErrorText}
                        onChange={(discount) => update({ discount })}
                      />
                    )}
                  </Field>
                )}
                <div className={orderStyles.orderWide}>
                  <Field label={t('order.orderNote', '订单备注')}>
                    {(id) => (
                      <Input.TextArea
                        id={id}
                        rows={quote ? 4 : 5}
                        maxLength={1024}
                        placeholder={t(
                          'order.orderNotePlaceholder',
                          '补充本单交付、开票或收款说明（选填）',
                        )}
                        value={draft.remark}
                        onChange={(event) =>
                          update({ remark: event.target.value })
                        }
                      />
                    )}
                  </Field>
                </div>
              </div>
              <aside className={orderStyles.summaryCard}>
                <header className={orderStyles.summaryHead}>
                  <strong>{t('order.amountSummary', '金额汇总')}</strong>
                  <span className={orderStyles.summaryCurrency}>
                    {draft.currency}
                  </span>
                </header>
                <dl className={orderStyles.summaryList} aria-live="polite">
                  {summaryHasDiscount && (
                    <>
                      <div>
                        <dt>{t('order.originalAmount', '商品原价')}</dt>
                        <dd>
                          {summaryOriginal !== undefined
                            ? money(summaryOriginal, draft.currency)
                            : '—'}
                        </dd>
                      </div>
                      {summaryHasLineDiscount && (
                        <div>
                          <dt>{t('order.lineDiscountTotal', '商品行优惠')}</dt>
                          <dd className={orderStyles.summaryDiscountMinus}>
                            − {money(summaryLineDiscount, draft.currency)}
                          </dd>
                        </div>
                      )}
                      {summaryHasOrderDiscount && (
                        <>
                          <div>
                            <dt>
                              {t(
                                'order.subtotalBeforeOrderDiscount',
                                '整单优惠前',
                              )}
                            </dt>
                            <dd>
                              {summarySubtotal !== undefined
                                ? money(summarySubtotal, draft.currency)
                                : '—'}
                            </dd>
                          </div>
                          <div>
                            <dt>
                              {t('order.orderDiscount', '整单优惠')}
                              {summaryOrderDiscountTag
                                ? ` · ${summaryOrderDiscountTag}`
                                : ''}
                            </dt>
                            <dd className={orderStyles.summaryDiscountMinus}>
                              − {money(summaryOrderDiscount, draft.currency)}
                            </dd>
                          </div>
                        </>
                      )}
                    </>
                  )}
                  <div>
                    <dt>
                      {quote
                        ? `${t('order.totalSale', '总售价')} · ${t('order.afterQuoteDiscount', '原报价优惠后')}`
                        : summaryHasDiscount
                          ? t('order.totalSaleAfterDiscount', '总售价 · 优惠后')
                          : t('order.totalSale', '总售价')}
                    </dt>
                    <dd>{amount(totals?.sale)}</dd>
                  </div>
                  <div>
                    <dt>
                      {t('order.tax', '税金')}
                      {draft.invoiceType === 'TAX_RATE'
                        ? ` · ${draft.taxRate || '—'}%`
                        : ''}
                    </dt>
                    <dd>
                      {saleReady && totals?.taxValid
                        ? money(totals.tax, draft.currency)
                        : '—'}
                    </dd>
                  </div>
                  <div className={orderStyles.summaryTotalRow}>
                    <dt>{t('order.receivable', '订单应收')}</dt>
                    <dd>
                      {money(
                        saleReady && totals?.valid
                          ? totals.receivable
                          : undefined,
                        draft.currency,
                      )}
                    </dd>
                  </div>
                </dl>
              </aside>
            </div>
          </Panel>
          {quote && (
            <Alert
              showIcon
              type="warning"
              title={t(
                'order.quotationLockedHint',
                '保存后将锁定报价 {number}，并生成一张订单。',
                {
                  number: quote.quoteNumber,
                },
              )}
            />
          )}
          {error && <Alert showIcon type="error" title={error} />}
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => history.push(orderPath)}>
              {t('order.cancel', '取消')}
            </Button>
            <Button
              type="primary"
              loading={mutation.isPending}
              disabled={
                blocked || ownership.isPending || ownership.isError || uncertain
              }
              onClick={submit}
            >
              {t('order.createOrder', '创建订单')}
            </Button>
          </div>
        </div>
      )}
      {picking && (
        <SkuPicker
          currency={draft.currency}
          onCancel={() => setPicking(false)}
          onSelect={(products) => {
            setPicking(false);
            update({
              rows: [
                ...draft.rows,
                ...products.map((product) => skuRow(product, draft.currency)),
              ],
            });
            const missing = products.filter(
              (product) =>
                product.referenceSalePrice == null ||
                product.referenceSaleCurrency !== draft.currency,
            ).length;
            message.success(
              missing
                ? t(
                    'order.addedWithMissingPrice',
                    '已添加 {count} 项商品，其中 {missing} 项需填写本单成交价，不会自动换汇。',
                    {
                      count: products.length,
                      missing,
                    },
                  )
                : t('order.added', '已添加 {count} 项商品。', {
                    count: products.length,
                    missing,
                  }),
            );
          }}
        />
      )}
    </WorkspacePage>
  );
}

export { GoodsEditor } from './GoodsEditor';

function QuoteLines({ quote }: { quote: Sales.Detail }) {
  const t = useI18n();
  return (
    <GoodsEditor
      readOnly
      currency={quote.currency}
      amounts={quote.items.map((line) => line.lineAmount)}
      originals={quote.items.map((line) => line.originalAmount)}
      rows={quote.items.map((line, index) => ({
        key: String(line.id ?? index),
        source: 'SKU',
        productName: line.productName,
        code: line.skuCode,
        specification: line.specificationText,
        quantity: String(line.quantity),
        unitPrice: String(line.unitPrice),
        unitName: line.unitName,
        quantityScale: line.quantityScale,
        productVersion: line.productVersion,
        skuVersion: line.skuVersion,
        images: line.images,
        discount: fromDiscount(line),
        remark: line.remark ?? '',
        discountText:
          line.discountRate != null
            ? t('order.foldShort', '{value} 折', {
                value: rateToFold(String(line.discountRate)),
              })
            : line.discountedAmount != null
              ? money(line.discountedAmount, quote.currency)
              : undefined,
      }))}
    />
  );
}
