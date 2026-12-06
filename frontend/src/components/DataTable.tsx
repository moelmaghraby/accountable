import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type Row,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Search,
  X,
} from "lucide-react";
import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import styles from "./DataTable.module.css";
import { PAGE_SIZES, useTableUrlState } from "./useTableUrlState";

// One collator for every comparison: localeCompare with options builds its rules on each
// call, which is slow across a thousand rows.
const collator = new Intl.Collator("en", { sensitivity: "base" });

/** Text A to Z ignoring case. Empty values are left as undefined, so they sort last. */
export function textSort<T>(a: Row<T>, b: Row<T>, id: string): number {
  return collator.compare(String(a.getValue(id)), String(b.getValue(id)));
}

/** Sort by a fixed order, such as stages in pipeline order. */
export function orderSort(order: readonly string[]) {
  return <T,>(a: Row<T>, b: Row<T>, id: string): number =>
    order.indexOf(a.getValue(id) as string) - order.indexOf(b.getValue(id) as string);
}

declare module "@tanstack/react-table" {
  // The names must match TanStack's own declaration for the interfaces to merge.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    numeric?: boolean;
  }
}

export interface DataTableProps<T extends { id: number }> {
  /** The table's accessible name, such as "Contacts". */
  label: string;
  rows: T[];
  columns: ColumnDef<T, unknown>[];
  /** The text of the searched columns for a row. */
  searchText: (row: T) => string;
  noun: { singular: string; plural: string };
  defaultSort: { id: string; desc: boolean };
  /** Filters from the address, such as status or stage, applied with the search. */
  filter?: (row: T) => boolean;
  rowName: (row: T) => string;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** Shown when there are no rows at all. */
  empty: ReactNode;
  /** Shown next to the search box, such as the status filter. */
  toolbar?: ReactNode;
}

/** A table with search, sortable headings, row menus and paging, all on the client (TABLE-1 to TABLE-6). */
export function DataTable<T extends { id: number }>({
  label,
  rows,
  columns,
  searchText,
  noun,
  defaultSort,
  filter,
  rowName,
  onEdit,
  onDelete,
  empty,
  toolbar,
}: DataTableProps<T>) {
  const state = useTableUrlState(defaultSort);
  const searchId = useId();

  // The box keeps its own text. React Router applies address changes in a transition, so a
  // box fed from the address lags behind fast typing, and React put the old value back,
  // dropping keystrokes. The address follows the box; the box only follows the address
  // (back, forward, a link) while it isn't being typed in.
  const [search, setSearchText] = useState(state.search);
  const typing = useRef(false);
  useEffect(() => {
    if (!typing.current) setSearchText(state.search);
  }, [state.search]);
  function changeSearch(value: string) {
    setSearchText(value);
    state.setSearch(value);
  }

  // Lowercased search text per row, worked out once per data load.
  const indexed = useMemo(
    () => rows.map((row) => [row, searchText(row).toLowerCase()] as const),
    [rows, searchText],
  );
  const query = search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      indexed
        .filter(([row, text]) => (!filter || filter(row)) && (!query || text.includes(query)))
        .map(([row]) => row),
    [indexed, filter, query],
  );

  const pageCount = Math.max(1, Math.ceil(filtered.length / state.pageSize));
  const pageIndex = Math.min(state.pageIndex, pageCount - 1);

  const table = useReactTable<T>({
    data: filtered,
    columns,
    state: { sorting: state.sorting, pagination: { pageIndex, pageSize: state.pageSize } },
    onSortingChange: (updater) =>
      state.setSorting(typeof updater === "function" ? updater(state.sorting) : updater),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getRowId: (row) => String(row.id),
    enableSortingRemoval: false,
    sortDescFirst: false,
    autoResetPageIndex: false,
    manualFiltering: true,
    // Numbers and ISO dates compare directly; text columns set textSort. (TanStack's automatic
    // choice for strings, "alphanumeric", splits every value with a regex: slow on large tables.)
    defaultColumn: { sortUndefined: "last", sortingFn: "basic" },
  });

  const pageRows = table.getRowModel().rows;
  const first = filtered.length === 0 ? 0 : pageIndex * state.pageSize + 1;
  const last = Math.min(filtered.length, (pageIndex + 1) * state.pageSize);

  if (rows.length === 0) return <>{empty}</>;

  return (
    <div className={styles.wrapper}>
      <div className={styles.toolbar}>
        <div className={styles.search}>
          <Search size={16} aria-hidden className={styles.searchIcon} />
          <label htmlFor={searchId} className="visually-hidden">
            Search {noun.plural}
          </label>
          <input
            id={searchId}
            type="search"
            className={styles.searchInput}
            placeholder={`Search ${noun.plural}`}
            value={search}
            onChange={(event) => changeSearch(event.target.value)}
            onFocus={() => (typing.current = true)}
            onBlur={() => (typing.current = false)}
            autoComplete="off"
          />
          {search && (
            <button
              type="button"
              className={styles.clear}
              aria-label="Clear the search box"
              onClick={() => changeSearch("")}
            >
              <X size={14} aria-hidden />
            </button>
          )}
        </div>
        {toolbar}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          message={
            query
              ? `No ${noun.plural} match "${search.trim()}".`
              : `No ${noun.plural} match these filters.`
          }
          action={
            query ? (
              <Button variant="secondary" onClick={() => changeSearch("")}>
                Clear search
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className={styles.scroller}>
            <table className={styles.table} aria-label={label}>
              <thead>
                {table.getHeaderGroups().map((group) => (
                  <tr key={group.id}>
                    {group.headers.map((header) => {
                      const sorted = header.column.getIsSorted();
                      const numeric = header.column.columnDef.meta?.numeric;
                      const canSort = header.column.getCanSort();
                      return (
                        <th
                          key={header.id}
                          scope="col"
                          className={numeric ? styles.numeric : undefined}
                          aria-sort={
                            canSort
                              ? sorted === "asc"
                                ? "ascending"
                                : sorted === "desc"
                                  ? "descending"
                                  : "none"
                              : undefined
                          }
                        >
                          {canSort ? (
                            <button
                              type="button"
                              className={styles.sortButton}
                              onClick={header.column.getToggleSortingHandler()}
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {sorted === "asc" ? (
                                <ArrowUp size={14} aria-hidden />
                              ) : sorted === "desc" ? (
                                <ArrowDown size={14} aria-hidden />
                              ) : (
                                <ArrowUpDown size={14} aria-hidden className={styles.unsorted} />
                              )}
                            </button>
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                        </th>
                      );
                    })}
                    <th scope="col" className={styles.actionsHeading}>
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                ))}
              </thead>
              <tbody>
                {pageRows.map((row) => (
                  <TableRow
                    key={row.id}
                    row={row}
                    name={rowName(row.original)}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.footer}>
            <p className={styles.count} aria-live="polite">
              Showing {first}–{last} of {filtered.length}
            </p>
            <div className={styles.paging}>
              <label className={styles.pageSize}>
                Rows per page
                <select
                  value={state.pageSize}
                  onChange={(event) => state.setPageSize(Number(event.target.value))}
                >
                  {PAGE_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <span className={styles.pageOf}>
                Page {pageIndex + 1} of {pageCount}
              </span>
              <Button
                variant="quiet"
                size="small"
                icon={ChevronLeft}
                onClick={() => state.setPageIndex(pageIndex - 1)}
                disabled={pageIndex === 0}
              >
                Previous
              </Button>
              <Button
                variant="quiet"
                size="small"
                onClick={() => state.setPageIndex(pageIndex + 1)}
                disabled={pageIndex >= pageCount - 1}
              >
                Next
                <ChevronRight size={16} aria-hidden />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

interface TableRowProps<T> {
  row: Row<T>;
  name: string;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
}

function TableRowInner<T>({ row, name, onEdit, onDelete }: TableRowProps<T>) {
  return (
    <tr>
      {row.getVisibleCells().map((cell) => (
        <td
          key={cell.id}
          className={cell.column.columnDef.meta?.numeric ? styles.numeric : undefined}
        >
          {flexRender(cell.column.columnDef.cell, cell.getContext())}
        </td>
      ))}
      <td className={styles.actionsCell}>
        <RowMenu
          name={name}
          onEdit={() => onEdit(row.original)}
          onDelete={() => onDelete(row.original)}
        />
      </td>
    </tr>
  );
}

const TableRow = memo(TableRowInner) as typeof TableRowInner;

/** Edit and Delete for one row, opened with a click or the keyboard (TABLE-4). */
export function RowMenu({
  name,
  onEdit,
  onDelete,
}: {
  name: string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <button type="button" className={styles.menuButton} aria-label={`Actions for ${name}`}>
          <MoreHorizontal size={18} aria-hidden />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className={styles.menu} align="end" sideOffset={4}>
          <DropdownMenu.Item className={styles.menuItem} onSelect={onEdit}>
            Edit
          </DropdownMenu.Item>
          <DropdownMenu.Item className={`${styles.menuItem} ${styles.danger}`} onSelect={onDelete}>
            Delete
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
