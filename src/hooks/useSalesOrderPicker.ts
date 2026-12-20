import { useEffect, useState } from 'react';
import { pageSize } from '@/components/Paginator';
import { cleanInput } from '@/utils/string';

type OrderPickerRecord = { id: string | number };

type PickerFilters = {
  keyword: string;
  salespersonId?: string;
  status?: Sales.OrderStatus;
  currency?: Sales.Currency;
};

export function useSalesOrderPicker<T extends OrderPickerRecord>() {
  const [filters, setFilters] = useState<PickerFilters>({ keyword: '' });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<T>();

  const updateFilters = (patch?: Partial<PickerFilters>) => {
    setFilters(patch ? (prev) => ({ ...prev, ...patch }) : { keyword: '' });
    setPage(1);
  };

  return {
    filters,
    queryParams: {
      keyword: cleanInput(filters.keyword),
      salespersonId: filters.salespersonId,
      status: filters.status,
      currency: filters.currency,
      pageNum: page,
      pageSize,
    },
    updateFilters,
    page,
    setPage,
    selected,
    setSelected,
  };
}

export function useDefaultOrderSelection<T extends OrderPickerRecord>(
  currentOrderId: string | number | null | undefined,
  records: T[] | undefined,
  picker: { selected?: T; setSelected: (next: T) => void },
) {
  const { selected, setSelected } = picker;
  useEffect(() => {
    if (!selected && currentOrderId && records?.length) {
      const matched = records.find(
        (item) => String(item.id) === String(currentOrderId),
      );
      if (matched) setSelected(matched);
    }
  }, [currentOrderId, records, selected, setSelected]);
}
