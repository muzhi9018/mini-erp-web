import type { ReactNode } from 'react';
import { useGridTableStyles } from './index.style';

export function GridTable({
  headers,
  widths,
  alignRight = [],
  minimum,
  edit,
  children,
}: {
  headers: string[];
  widths?: (number | undefined)[];
  alignRight?: number[];
  minimum?: number;
  edit?: boolean;
  children: ReactNode;
}) {
  const { styles } = useGridTableStyles();
  return (
    <div className={styles.tableScroll}>
      <table
        className={`${styles.table} ${edit ? `${styles.editTable} erp-table-custom` : 'erp-data-table'}`}
        style={{ minWidth: minimum, tableLayout: widths ? 'fixed' : undefined }}
      >
        {widths && (
          <colgroup>
            {widths.map((width, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: Column positions define the table schema.
              <col key={index} style={{ width }} />
            ))}
          </colgroup>
        )}
        <thead>
          <tr>
            {headers.map((label, index) => (
              <th
                key={label}
                scope="col"
                className={
                  alignRight.includes(index) ? 'quote-right' : undefined
                }
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export default GridTable;
