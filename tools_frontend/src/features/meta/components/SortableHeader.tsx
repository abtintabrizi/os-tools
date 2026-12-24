import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";

import type { SortState } from "../types";

export function SortableHeader<Key extends string>({
  column,
  label,
  sort,
  onSort,
  alignLeft = false,
  help,
}: {
  column: Key;
  label: string;
  sort: SortState<Key>;
  onSort: (key: Key) => void;
  alignLeft?: boolean;
  help?: ReactNode;
}) {
  const active = sort.key === column;

  return (
    <th
      scope="col"
      aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}
      className={alignLeft ? "" : "text-center"}
    >
      <span className={`inline-flex items-center ${help ? "gap-1 px-3" : ""} ${active ? "text-tools-gold" : ""}`}>
        <button
          className={`${alignLeft || help ? "inline-flex" : "inline-grid grid-cols-[13px_auto_13px]"} items-center gap-1 ${help ? "" : "px-3"} py-3 font-bold transition-colors hover:text-white`}
          onClick={() => onSort(column)}
        >
          {!alignLeft && !help && <span aria-hidden="true" />}
          {label}
          <span className={`${help ? "order-first" : ""} ${active ? "" : "invisible"}`} aria-hidden="true">
            {active && !sort.descending ? <ArrowUp size={13} /> : <ArrowDown size={13} />}
          </span>
        </button>
        {help}
      </span>
    </th>
  );
}
