from __future__ import annotations
import json
import csv
import io
from typing import Any


def format_table(headers: list[str], rows: list[list[str]], max_col_width: int = 40) -> str:
    """Format data as an ASCII table."""
    if not rows:
        return "No results found."

    # Truncate columns
    truncated = []
    for row in rows:
        truncated.append([str(c)[:max_col_width] for c in row])

    # Calculate widths
    widths = [len(h) for h in headers]
    for row in truncated:
        for i, cell in enumerate(row):
            if i < len(widths):
                widths[i] = max(widths[i], len(cell))

    # Build table
    sep = "+" + "+".join("-" * (w + 2) for w in widths) + "+"
    header_line = "|" + "|".join(f" {h:<{widths[i]}} " for i, h in enumerate(headers)) + "|"
    lines = [sep, header_line, sep]
    for row in truncated:
        line = "|" + "|".join(
            f" {row[i] if i < len(row) else '':<{widths[i]}} " for i in range(len(widths))
        ) + "|"
        lines.append(line)
    lines.append(sep)
    return "\n".join(lines)


def format_json(data: Any) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False)


def format_csv(headers: list[str], rows: list[list[str]]) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(headers)
    writer.writerows(rows)
    return output.getvalue()
