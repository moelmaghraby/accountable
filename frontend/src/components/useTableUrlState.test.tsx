import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { BrowserRouter } from "react-router-dom";
import { useTableUrlState } from "./useTableUrlState";

const DEFAULT_SORT = { id: "name", desc: false };

// A BrowserRouter on jsdom's history, like the app: the hook builds on window.location.
function renderAt(search: string, defaultSort = DEFAULT_SORT) {
  window.history.replaceState(null, "", `/contacts${search}`);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <BrowserRouter>{children}</BrowserRouter>
  );
  return renderHook(() => useTableUrlState(defaultSort), { wrapper });
}

const address = () => window.location.search;

test("with an empty address, the table uses its defaults", () => {
  const { result } = renderAt("");
  expect(result.current).toMatchObject({
    search: "",
    sorting: [DEFAULT_SORT],
    pageSize: 25,
    pageIndex: 0,
  });
});

test("the address sets the search, sort, page size and page", () => {
  const { result } = renderAt("?q=ana&sort=created&dir=desc&size=50&page=3");
  expect(result.current).toMatchObject({
    search: "ana",
    sorting: [{ id: "created", desc: true }],
    pageSize: 50,
    pageIndex: 2,
  });
});

test("a sort without a direction is ascending, even when the default is descending", () => {
  const { result } = renderAt("?sort=name", { id: "updated", desc: true });
  expect(result.current.sorting).toEqual([{ id: "name", desc: false }]);
});

test("an unknown page size or page falls back to the first", () => {
  const { result } = renderAt("?size=33&page=-4");
  expect(result.current.pageSize).toBe(25);
  expect(result.current.pageIndex).toBe(0);
});

test("searching goes back to the first page", () => {
  const { result } = renderAt("?page=3");
  act(() => result.current.setSearch("maria"));
  expect(address()).toBe("?q=maria");
  expect(result.current.search).toBe("maria");
});

test("sorting is written to the address, and the default sort leaves it clean", () => {
  const { result } = renderAt("?page=2");
  act(() => result.current.setSorting([{ id: "email", desc: true }]));
  expect(address()).toBe("?sort=email&dir=desc");
  act(() => result.current.setSorting([{ id: "email", desc: false }]));
  expect(address()).toBe("?sort=email&dir=asc");
  act(() => result.current.setSorting([]));
  expect(address()).toBe("");
  expect(result.current.sorting).toEqual([DEFAULT_SORT]);
});

test("the page size is written unless it's the first size, and resets the page", () => {
  const { result } = renderAt("?page=2");
  act(() => result.current.setPageSize(100));
  expect(address()).toBe("?size=100");
  act(() => result.current.setPageSize(25));
  expect(address()).toBe("");
});

test("the page is written as a number from 1, and the first page leaves it out", () => {
  const { result } = renderAt("?q=ana");
  act(() => result.current.setPageIndex(1));
  expect(address()).toBe("?q=ana&page=2");
  expect(result.current.pageIndex).toBe(1);
  act(() => result.current.setPageIndex(0));
  expect(address()).toBe("?q=ana");
});
