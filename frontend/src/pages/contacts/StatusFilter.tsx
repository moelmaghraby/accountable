import * as RadioGroup from "@radix-ui/react-radio-group";
import { useSearchParams } from "react-router-dom";
import type { Contact } from "../../api/types";
import { useUpdateSearchParams } from "../../lib/searchParams";
import { STATUS_INFO, STATUSES, type Status } from "../../lib/stages";
import styles from "./StatusFilter.module.css";

export function useStatusFilter(): [Status | null, (status: Status | null) => void] {
  const [params] = useSearchParams();
  const update = useUpdateSearchParams();
  const raw = params.get("status");
  const status = STATUSES.includes(raw as Status) ? (raw as Status) : null;
  return [status, (next) => update({ status: next }, { resetPage: true })];
}

/** All, Leads, Qualified or Customers, each with its count (CON-2). */
export function StatusFilter({ contacts }: { contacts: Contact[] }) {
  const [status, setStatus] = useStatusFilter();
  const counts = { all: contacts.length, lead: 0, qualified: 0, customer: 0 };
  for (const contact of contacts) counts[contact.status] += 1;
  const options: Array<{ value: "all" | Status; label: string; count: number }> = [
    { value: "all", label: "All", count: counts.all },
    ...STATUSES.map((s) => ({ value: s, label: STATUS_INFO[s].plural, count: counts[s] })),
  ];
  return (
    <RadioGroup.Root
      className={styles.filter}
      aria-label="Show contacts"
      value={status ?? "all"}
      onValueChange={(value) => setStatus(value === "all" ? null : (value as Status))}
      orientation="horizontal"
    >
      {options.map((option) => (
        <RadioGroup.Item key={option.value} value={option.value} className={styles.option}>
          {option.label}
          <span className={`${styles.count} mono`}>{option.count}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
