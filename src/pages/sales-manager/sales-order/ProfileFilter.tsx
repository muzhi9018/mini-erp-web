import { useInfiniteQuery } from '@tanstack/react-query';
import { Button, Select } from 'antd';
import { useState } from 'react';
import { listAgents } from '@/services/team/agent';
import { listSalespeople } from '@/services/team/salesperson';
import { useOrderText } from './shared';

export default function ProfileFilter({
  kind,
  value,
  onChange,
}: {
  kind: Team.Kind;
  value?: string;
  onChange?: (id?: string) => void;
}) {
  const t = useOrderText();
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
            label: t('list.agentLinkedUnavailable'),
            disabled: true,
          },
          {
            value: '__agent-none',
            label: t('list.agentNoneUnavailable'),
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
        aria-label={t(kind === 'agent' ? 'agentFilter' : 'salespersonFilter')}
        placeholder={t(
          kind === 'agent' ? 'list.allAgent' : 'list.allSalesperson',
        )}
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
          {t('moreOptions')}
        </Button>
      )}
      {query.isError && (
        <Button size="small" onClick={() => query.refetch()}>
          {t('retryOptions')}
        </Button>
      )}
    </div>
  );
}
