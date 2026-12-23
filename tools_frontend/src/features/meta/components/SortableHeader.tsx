import { ArrowDown, ArrowUp } from "lucide-react";

import type { SortState } from "../types";

export function SortableHeader<Key extends string>({
  column,
  label,
  sort,
  onSort,
  alignLeft = false,
}: {
  column: Key;
  label: string;
  sort: SortState<Key>;
  onSort: (key: Key) => void;
  alignLeft?: boolean;
}) {
  const active = sort.key === column;

  return (
    <th
      scope="col"
      aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}
      className={alignLeft ? "" : "text-center"}
    >
      <button
        className={`${alignLeft ? "inline-flex" : "inline-grid grid-cols-[13px_auto_13px]"} items-center gap-1 px-3 py-3 font-bold transition-colors hover:text-white ${active ? "text-tools-gold" : ""}`}
        onClick={() => onSort(column)}
      >
        {!alignLeft && <span aria-hidden="true" />}
        {label}
        <span className={active ? "" : "invisible"} aria-hidden="true">
          {active && !sort.descending ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
        </span>
      </button>
    </th>
  );
}
