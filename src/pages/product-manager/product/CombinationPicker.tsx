import { ProTable } from '@ant-design/pro-components';
import type { CSSProperties, Key } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { useStyles } from '../index.style';
import { ProductCount, useDraftPagination } from '../shared';
import { sameId } from '../utils';
import type { DraftCombination } from './batchFill';

export default function CombinationPicker({
  heading,
  hint,
  rows,
  specs,
  units,
  selected,
  disabled = false,
  onChange,
}: {
  heading?: string;
  hint?: string;
  rows: DraftCombination[];
  specs: Product.SpecInput[];
  units: Product.Unit[];
  selected: Key[];
  disabled?: boolean;
  onChange: (keys: Key[]) => void;
}) {
  const t = useI18n();
  const pagination = useDraftPagination();
  const { styles } = useStyles();
  const toggle = (key: string) =>
    onChange(
      selected.includes(key)
        ? selected.filter((value) => value !== key)
        : [...selected, key],
    );
  return (
    <div>
      <div
        className={`${heading ? styles.content : 'mb-3'} flex flex-wrap items-center justify-between gap-2`}
      >
        <div>
          {heading && (
            <h2 className="m-0 text-[19px] font-semibold">{heading}</h2>
          )}
          <p className={`m-0 text-xs ${styles.muted}`}>
            {hint ??
              t('product.chooseCombinationsHint', '勾选要建立 SKU 的组合。')}
          </p>
        </div>
        <span role="status">
          <ProductCount accent>
            {t('product.selectedOf', '已选择 {count} / {total} 条 SKU', {
              count: selected.length,
              total: rows.length,
            })}
          </ProductCount>
        </span>
      </div>
      <ProTable<DraftCombination>
        className={`${styles.table} ${styles.draftGrid} ${styles.combinationGrid}`}
        style={{ '--product-spec-columns': specs.length } as CSSProperties}
        rowKey="key"
        size="small"
        search={false}
        options={false}
        dateFormatter="string"
        toolBarRender={false}
        cardProps={false}
        dataSource={rows}
        pagination={{
          ...pagination,
          pageSize: 12,
          disabled,
          showTotal: (total, [from, to]) =>
            t(
              'product.combinationTotal',
              '第 {from}–{to} 条 · 共 {total} 个组合',
              { from, to, total },
            ),
        }}
        rowSelection={{
          columnTitle: t('product.combinationChoice', '选择'),
          selectedRowKeys: selected,
          onChange,
          hideSelectAll: true,
          getCheckboxProps: (row) => ({
            disabled,
            'aria-label': t('product.selectCombination', '选择组合 {name}', {
              name: row.label,
            }),
          }),
        }}
        rowClassName={() => 'cursor-pointer'}
        onRow={(row) => ({
          tabIndex: disabled ? -1 : 0,
          'aria-selected': selected.includes(row.key),
          onClick: (event) => {
            if (
              !disabled &&
              !(event.target as HTMLElement).closest('.ant-checkbox-wrapper')
            )
              toggle(row.key);
          },
          onKeyDown: (event) => {
            if (
              !disabled &&
              event.target === event.currentTarget &&
              (event.key === 'Enter' || event.key === ' ')
            ) {
              event.preventDefault();
              toggle(row.key);
            }
          },
        })}
        columns={specs.map((spec) => ({
          key: spec.clientKey,
          title: spec.name,
          render: (_: unknown, row: DraftCombination) => {
            const selection = row.selections.find(
              (item) => item.specClientKey === spec.clientKey,
            );
            const value = spec.values.find(
              (item) => item.clientKey === selection?.valueClientKey,
            );
            const unit = units.find((item) => sameId(item.id, spec.unitId));
            return (
              <span>
                {value?.textValue ?? value?.numberValue ?? '—'}
                {unit && <small className={styles.muted}> {unit.name}</small>}
              </span>
            );
          },
        }))}
      />
    </div>
  );
}
