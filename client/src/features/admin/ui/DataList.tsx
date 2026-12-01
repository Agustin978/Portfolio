import type { ReactNode } from 'react';
import { useMediaQuery } from './useMediaQuery';

export interface Column<Row> {
  key: string;
  header: string;
  cell: (row: Row) => ReactNode;
}

interface DataListProps<Row> {
  // Names the table, or the list of cards.
  caption: string;
  // The first column identifies the row: it is its header, and the heading of its card.
  columns: [Column<Row>, ...Column<Row>[]];
  rows: Row[];
  rowKey: (row: Row) => string | number;
  // What to show when there are no rows.
  empty: ReactNode;
}

export const TABLE_QUERY = '(min-width: 768px)';

// A real table from 768 px. Below that, one card per row, with the same content in the same order.
// Only one of the two is rendered: hiding the other with CSS would duplicate its buttons and ids.
export function DataList<Row>({ caption, columns, rows, rowKey, empty }: DataListProps<Row>) {
  const asTable = useMediaQuery(TABLE_QUERY);
  const [main, ...rest] = columns;

  if (rows.length === 0) return <>{empty}</>;

  if (!asTable) {
    return (
      <ul aria-label={caption} className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((row) => (
          <li key={rowKey(row)} className="rounded-card border border-border bg-surface p-4">
            <h2 className="m-0 text-lg leading-tight font-semibold wrap-anywhere">
              {main.cell(row)}
            </h2>
            <dl className="m-0 flex flex-col">
              {rest.map(({ key, header, cell }) => (
                <div key={key} className="pt-3">
                  <dt className="text-sm text-muted">{header}</dt>
                  <dd className="m-0 text-base wrap-anywhere">{cell(row)}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    );
  }

  // No wrap-anywhere here, unlike in the cards: it lets a table shrink its columns until ordinary
  // words break. A column with long URLs can ask for it in its own cell.
  return (
    <table className="w-full border-collapse text-left text-base">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-border-strong">
          {columns.map(({ key, header }) => (
            <th key={key} scope="col" className="p-3 text-sm font-medium text-muted">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)} className="border-b border-border">
            <th scope="row" className="p-3 font-medium">
              {main.cell(row)}
            </th>
            {rest.map(({ key, cell }) => (
              <td key={key} className="p-3">
                {cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
