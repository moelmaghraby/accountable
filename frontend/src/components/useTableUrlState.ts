/** A table's search, sort, page size and page, kept in the address (TABLE-6). */

import type { SortingState } from "@tanstack/react-table";
import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useUpdateSearchParams } from "../lib/searchParams";

export const PAGE_SIZES = [25, 50, 100] as const;

export interface TableUrlState {
  search: string;
  sorting: SortingState;
  pageSize: number;
  pageIndex: number;
  setSearch: (search: string) => void;
  setSorting: (sorting: SortingState) => void;
  setPageSize: (size: number) => void;
  setPageIndex: (index: number) => void;
}

export function useTableUrlState(defaultSort: { id: string; desc: boolean }): TableUrlState {
  const [params] = useSearchParams();
  const updateParams = useUpdateSearchParams();
  const update = (changes: Record<string, string | null>, resetPage = false) =>
    updateParams(changes, { resetPage });

  const search = params.get("q") ?? "";
  const sortId = params.get("sort") ?? defaultSort.id;
  const dir = params.get("dir");
  const desc = dir ? dir === "desc" : params.get("sort") ? false : defaultSort.desc;
  const sizeParam = Number(params.get("size"));
  const pageSize = (PAGE_SIZES as readonly number[]).includes(sizeParam)
    ? sizeParam
    : PAGE_SIZES[0];
  const pageIndex = Math.max(0, (Number(params.get("page")) || 1) - 1);
  const sorting = useMemo(() => [{ id: sortId, desc }], [sortId, desc]);

  return {
    search,
    sorting,
    pageSize,
    pageIndex,
    setSearch: (value) => update({ q: value }, true),
    setSorting: (next) => {
      const first = next[0] ?? defaultSort;
      const isDefault = first.id === defaultSort.id && first.desc === defaultSort.desc;
      update(
        { sort: isDefault ? null : first.id, dir: isDefault ? null : first.desc ? "desc" : "asc" },
        true,
      );
    },
    setPageSize: (size) => update({ size: size === PAGE_SIZES[0] ? null : String(size) }, true),
    setPageIndex: (index) => update({ page: index === 0 ? null : String(index + 1) }),
  };
}
