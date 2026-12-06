import { Link } from "react-router-dom";
import type { DealSummary } from "../api/types";
import { formatShortDate } from "../lib/dates";
import { formatMoney } from "../lib/money";
import listStyles from "../pages/RecordLists.module.css";
import { LateBadge, StageBadge } from "./Badge";
import { LinkedList } from "./RecordLayout";

/** Deals on a record page: name, stage, value and close date, each linking to the deal. */
export function DealList({ deals }: { deals: DealSummary[] }) {
  return (
    <LinkedList>
      {deals.map((deal) => (
        <li key={deal.id}>
          <div className={listStyles.main}>
            <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
            <span className={listStyles.sub}>
              {deal.close_date ? (
                <>
                  Close date <span className="mono">{formatShortDate(deal.close_date)}</span>
                </>
              ) : (
                "No close date"
              )}
              {deal.is_late && <LateBadge />}
            </span>
          </div>
          <StageBadge stage={deal.stage} />
          <span className={`${listStyles.value} mono`}>{formatMoney(deal.value_cents)}</span>
        </li>
      ))}
    </LinkedList>
  );
}


