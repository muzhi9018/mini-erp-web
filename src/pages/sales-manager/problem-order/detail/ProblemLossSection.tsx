import { type ProColumns, ProTable } from '@ant-design/pro-components';
import { Link } from '@umijs/max';
import { Tag } from 'antd';
import { Panel } from '@/components/Panel';
import { useStyles } from '@/components/WorkspacePage/index.style';
import { useI18n } from '@/hooks/useI18n';
import problemZh from '@/locales/zh-CN/problem';
import { centsText, cny } from '@/pages/finance-manager/shared';
import { money } from '@/utils/money';
import type { ProtectedLossItem } from '../lossSources';
import { lossSourceTypeKey, problemDetailPath } from '../shared';

export function ProblemLossSection({
  problem,
  protectedOwnItems,
}: {
  problem: Sales.Problem;
  protectedOwnItems: Map<string, ProtectedLossItem>;
}) {
  const t = useI18n();
  const { styles } = useStyles();
  const currency = problem.orderCurrency ?? 'CNY';
  const activeRevision = problem.confirmedRevision ?? problem.draftRevision;
  const lossColumns: ProColumns<Sales.ProblemLossItem>[] = [
    {
      title: t('problem.lossItemDesc', '损失项目及说明'),
      dataIndex: 'description',
      key: 'description',
    },
    {
      title: t('problem.lossItemSourceType', '计损归属 / 已计损来源'),
      key: 'sourceType',
      render: (_, li) => (
        <Tag color={li.sourceType ? 'default' : 'blue'}>
          {t(
            `problem.${lossSourceTypeKey(li.sourceType)}`,
            (problemZh as Record<string, string>)[
              lossSourceTypeKey(li.sourceType)
            ],
          )}
        </Tag>
      ),
    },
    {
      title: t('problem.lossItemAmount', '金额（CNY）'),
      key: 'amount',
      align: 'right',
      render: (_, li) => (
        <span className="font-medium tabular-nums">{cny(li.amount)}</span>
      ),
    },
    {
      title: t('problem.detailExistingSource', '已体现来源引用'),
      key: 'sourceId',
      render: (_, li) => (
        <span className="font-mono text-xs">
          {li.sourceLabel || li.sourceId || '—'}
        </span>
      ),
    },
    {
      title: t('problem.lossItemRefUsageCol', '他单引用情况（CNY）'),
      key: 'refUsage',
      render: (_, li) => {
        const prot =
          !li.sourceType && li.id != null
            ? protectedOwnItems.get(String(li.id))
            : undefined;
        return (
          <div className="text-xs">
            {prot ? (
              <div className="flex flex-wrap items-center gap-1">
                <Tag color="orange">
                  {t(
                    'problem.lossItemReferencedAmountTag',
                    '已被引用 {amount}',
                    {
                      amount: cny(centsText(prot.referencedAmountCents)),
                    },
                  )}
                </Tag>
                {prot.referencingProblems.map((ref, refIdx) => (
                  <span key={String(ref.id)}>
                    {refIdx > 0 ? '、' : ''}
                    <Link to={problemDetailPath(ref.id)}>
                      {ref.problemNumber}
                    </Link>
                  </span>
                ))}
              </div>
            ) : (
              <span className={styles.muted}>—</span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Panel title={t('problem.detailSectionLoss', '双币种损失与计损口径')}>
      <div className="mt-3 grid gap-4">
        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-sm">
                {t('problem.detailOriginalCardTitle', '销售币种损失（仅溯源）')}
              </strong>
              <Tag>{currency}</Tag>
            </div>
            <div className="mt-2 text-lg font-semibold tabular-nums">
              {problem.originalLossAmount != null
                ? money(problem.originalLossAmount, currency)
                : `${currency} · ${t('problem.notRecorded', '未记录')}`}
            </div>
            <div className={`mt-1 ${styles.muted}`}>
              {t(
                'problem.detailOriginalLossHint',
                '币种沿用原订单，仅用于溯源。该金额不折算为人民币，不与人民币损失相加，也不生成外币流水。',
              )}
            </div>
          </div>

          <div className="rounded-lg border border-[var(--ant-color-border-secondary)] p-3">
            <div className="flex items-center justify-between">
              <strong className="text-sm">
                {t('problem.detailCnyCardTitle', '人民币损失与经营核算（CNY）')}
              </strong>
              <Tag color="blue">CNY</Tag>
            </div>
            <dl className="mt-2 grid gap-2 sm:grid-cols-3">
              <div>
                <dt className={styles.muted}>
                  {t('problem.fieldLossAmount', '人民币确认损失（CNY）')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {problem.confirmedLossAmount != null
                    ? cny(problem.confirmedLossAmount)
                    : activeRevision?.lossAmount != null
                      ? `${cny(activeRevision.lossAmount)} (${t('problem.revDraft', '待确认')})`
                      : '—'}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.detailNewLoss', '本次新增计损额（CNY）')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums text-[var(--ant-color-primary-text)]">
                  {problem.confirmedNewLossAmount != null
                    ? cny(problem.confirmedNewLossAmount)
                    : activeRevision?.newLossAmount != null
                      ? cny(activeRevision.newLossAmount)
                      : '—'}
                </dd>
              </div>
              <div>
                <dt className={styles.muted}>
                  {t('problem.detailCompanyShare', '计划公司承担（CNY）')}
                </dt>
                <dd className="m-0 font-semibold tabular-nums">
                  {problem.plannedCompanyBearAmount != null
                    ? cny(problem.plannedCompanyBearAmount)
                    : '—'}
                </dd>
              </div>
            </dl>
            {activeRevision?.lossRemark && (
              <div className={`mt-2 ${styles.muted}`}>
                {t('problem.detailLossRemark', '损失组成说明：{remark}', {
                  remark: activeRevision.lossRemark,
                })}
              </div>
            )}
          </div>
        </div>

        {activeRevision?.lossItems && activeRevision.lossItems.length > 0 && (
          <ProTable<Sales.ProblemLossItem>
            rowKey={(li, idx) => String(li.id ?? idx ?? 0)}
            columns={lossColumns}
            dataSource={activeRevision.lossItems}
            search={false}
            options={false}
            dateFormatter="string"
            pagination={false}
            toolBarRender={false}
            cardProps={false}
            scroll={{ x: 680 }}
          />
        )}
      </div>
    </Panel>
  );
}
