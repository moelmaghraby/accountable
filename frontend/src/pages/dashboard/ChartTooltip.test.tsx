import { render, screen } from "@testing-library/react";
import type { ChartPoint } from "./chartData";
import { ChartTooltip } from "./ChartTooltip";

function point(extra: Partial<ChartPoint> = {}): ChartPoint {
  return {
    month: "2026-12-01",
    revenue_cents: 1_250_000,
    deals_won: 3,
    label: "Dec",
    long: "December 2026",
    current: true,
    ...extra,
  };
}

test("shows the month, the deals won and the revenue", () => {
  render(<ChartTooltip active payload={[{ payload: point() }]} />);
  expect(screen.getByText("December 2026")).toBeInTheDocument();
  expect(screen.getByText(/won$/)).toHaveTextContent("3 deals won");
  expect(screen.getByText("$12,500")).toBeInTheDocument();
});

test("says deal, not deals, for a single win", () => {
  render(<ChartTooltip active payload={[{ payload: point({ deals_won: 1 }) }]} />);
  expect(screen.getByText(/won$/)).toHaveTextContent("1 deal won");
});

test("shows nothing while the pointer is off the chart or over no month", () => {
  const { container, rerender } = render(
    <ChartTooltip active={false} payload={[{ payload: point() }]} />,
  );
  expect(container).toBeEmptyDOMElement();
  rerender(<ChartTooltip active payload={[]} />);
  expect(container).toBeEmptyDOMElement();
});

test("inside the Midnight panel it's the white tooltip on a light surface", () => {
  render(<ChartTooltip active onMidnight payload={[{ payload: point() }]} />);
  const tooltip = screen.getByText("December 2026").parentElement;
  expect(tooltip).toHaveClass("tooltipOnMidnight", "light-surface");
  expect(tooltip).toHaveTextContent("3 deals won");
  expect(tooltip).toHaveTextContent("$12,500");
});

test("elsewhere it's the raised tooltip, which follows the mode", () => {
  render(<ChartTooltip active payload={[{ payload: point() }]} />);
  const tooltip = screen.getByText("December 2026").parentElement;
  expect(tooltip).toHaveClass("tooltipRaised");
  expect(tooltip).not.toHaveClass("light-surface");
  expect(tooltip).toHaveTextContent("3 deals won");
  expect(tooltip).toHaveTextContent("$12,500");
});
