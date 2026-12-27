import { Table } from "@/components/ui/table";

export function ChartData({
  label,
  columns,
  rows,
}: {
  label: string;
  columns: string[];
  rows: (string | number)[][];
}) {
  if (!rows.length)
    return (
      <p className="text-sm text-muted-foreground">
        No {label.toLowerCase()} available for this period.
      </p>
    );
  return (
    <details className="module-data">
      <summary>View {label.toLowerCase()}</summary>
      <Table regionLabel={label}>
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([heading, ...cells], index) => (
            <tr key={index}>
              <th scope="row">{heading}</th>
              {cells.map((cell, col) => (
                <td key={columns[col + 1]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
    </details>
  );
}
