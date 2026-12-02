import type { ReactNode } from "react";

interface RootProps {
  label: string;
  children: ReactNode;
}

function Root({ label, children }: RootProps) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table aria-label={label} className="w-full min-w-full border-collapse text-left text-sm">
        {children}
      </table>
    </div>
  );
}

interface HeadProps {
  columns: readonly string[];
}

function Head({ columns }: HeadProps) {
  return (
    <thead>
      <tr className="border-b border-subtle text-xs uppercase tracking-wider text-muted">
        {columns.map((column) => (
          <th key={column} scope="col" className="whitespace-nowrap py-2 pr-3 font-medium last:pr-0">
            {column}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function Body({ children }: { children: ReactNode }) {
  return <tbody>{children}</tbody>;
}

interface RowProps {
  children: ReactNode;
}

function Row({ children }: RowProps) {
  return <tr className="border-b border-subtle align-top last:border-0">{children}</tr>;
}

interface CellProps {
  children: ReactNode;
  className?: string;
  mono?: boolean;
  numeric?: boolean;
}

function Cell({ children, className, mono = false, numeric = false }: CellProps) {
  const classes = [
    "py-2 pr-3 last:pr-0",
    mono ? "font-mono" : "",
    numeric ? "tabular-nums" : "",
    className ?? "",
  ]
    .filter((entry) => entry.length > 0)
    .join(" ");

  return <td className={classes}>{children}</td>;
}

/**
 * Compound table API: `DataTable.Root`, `.Head`, `.Body`, `.Row`, `.Cell`.
 * Markup stays a real `<table>` with column headers, so screen readers get
 * row/column semantics for free.
 */
export const DataTable = Object.assign(Root, {
  Root,
  Head,
  Body,
  Row,
  Cell,
});
