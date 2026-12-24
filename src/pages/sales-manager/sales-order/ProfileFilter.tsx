import { useInfiniteQuery } from '@tanstack/react-query';
import { Button, Select } from 'antd';
import { useState } from 'react';
import { useI18n } from '@/hooks/useI18n';
import { listAgents } from '@/services/team/agent';
import { listSalespeople } from '@/services/team/salesperson';

export default function ProfileFilter({
  kind,
  value,
  onChange,
}: {
  kind: Team.Kind;
  value?: string;
  onChange?: (id?: string) => void;
}) {
  const t = useI18n();
  const [keyword, setKeyword] = useState('');
  const [selected, setSelected] = useState<{ value: string; label?: string }>();
  const query = useInfiniteQuery({
    queryKey: ['order-filter-profiles', kind, keyword],
    initialPageParam: 1,
    queryFn: async ({ pageParam }): Promise<Common.Page<Team.Profile>> =>
      (kind === 'agent' ? listAgents : listSalespeople)({
        pageNum: pageParam,
        pageSize: 50,
        keyword: keyword.trim() || undefined,
      }),
    getNextPageParam: (last, pages) =>
      pages.reduce((sum, page) => sum + page.records.length, 0) < last.total
        ? pages.length + 1
        : undefined,
    retry: false,
  });
  const options =
    query.data?.pages
      .flatMap((page) => page.records)
      .map((profile) => ({
        value: String(profile.id),
        label: profile.name,
      })) ?? [];
  const relationOptions =
    kind === 'agent' && !keyword.trim()
      ? [
          {
            value: '__agent-linked',
            label: t(
              'order.list.agentLinkedUnavailable',
              '已关联代理（暂不可用）',
            ),
            disabled: true,
          },
          {
            value: '__agent-none',
            label: t('order.list.agentNoneUnavailable', '无代理（暂不可用）'),
            disabled: true,
          },
        ]
      : [];
  const matched = value
    ? options.find((option) => option.value === value)
    : undefined;
  const label =
    matched?.label ??
    (value && selected?.value === value ? selected.label : value);
  return (
    <div className="grid w-full gap-1 sm:w-[180px]">
      <Select
        aria-label={
          kind === 'agent'
            ? t('order.agentFilter', '筛选代理')
            : t('order.salespersonFilter', '筛选销售员')
        }
        placeholder={
          kind === 'agent'
            ? t('order.list.allAgent', '全部归属')
            : t('order.list.allSalesperson', '全部销售员')
        }
        showSearch={{ filterOption: false, onSearch: setKeyword }}
        allowClear
        labelInValue
        loading={query.isPending}
        value={value ? { value, label } : undefined}
        options={[...relationOptions, ...options]}
        onChange={(option) => {
          setSelected(option);
          onChange?.(option?.value);
        }}
      />
      {query.hasNextPage && (
        <Button
          size="small"
          loading={query.isFetchingNextPage}
          onClick={() => query.fetchNextPage()}
        >
          {t('order.moreOptions', '加载更多选项')}
        </Button>
      )}
      {query.isError && (
        <Button size="small" onClick={() => query.refetch()}>
          {t('order.retryOptions', '选项加载失败，重试')}
        </Button>
      )}
    </div>
  );
}
