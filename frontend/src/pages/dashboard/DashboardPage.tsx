import { Plus } from "lucide-react";
import { useState } from "react";
import { useDashboard } from "../../api/queries";
import { Button } from "../../components/Button";
import { FollowUpList } from "../../components/FollowUpList";
import { LoadState } from "../../components/LoadState";
import { usePageTitle } from "../../components/PageHeader";
import { MidnightPanel } from "../../components/Panel";
import { formatLongDate } from "../../lib/dates";
import { DealForm } from "../deals/DealForm";
import styles from "./Dashboard.module.css";
import { DealsWonChart } from "./DealsWonChart";
import { Funnel } from "./Funnel";
import { HeadlineTiles } from "./HeadlineTiles";
import { PipelineByStage } from "./PipelineByStage";
import { RecentActivity } from "./RecentActivity";
import { RevenueChart } from "./RevenueChart";

/** The dashboard (DASH-1 to DASH-8), in the layout of spec section 6. */
export function DashboardPage() {
  usePageTitle("Dashboard");
  const dashboard = useDashboard();
  const [adding, setAdding] = useState(false);
  const data = dashboard.data;

  return (
    <>
      <MidnightPanel className={styles.midnight}>
        <header className={styles.top}>
          <div>
            <h1 className={styles.title}>Dashboard</h1>
            <p className={styles.accent}>Here's how sales are going this month.</p>
          </div>
          <div className={styles.topRight}>
            {data && <p className={`${styles.today} mono`}>{formatLongDate(data.today)}</p>}
            <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>
              New deal
            </Button>
          </div>
        </header>
        {data && (
          <>
            <HeadlineTiles headline={data.headline} />
            <RevenueChart months={data.months} />
          </>
        )}
      </MidnightPanel>
      {dashboard.data === undefined ? (
        <LoadState
          what="the dashboard"
          error={dashboard.error}
          onRetry={() => dashboard.refetch()}
        />
      ) : (
        <>
          <div className={styles.rowTwo}>
            <PipelineByStage blocks={data!.pipeline_by_stage} onNewDeal={() => setAdding(true)} />
            <DealsWonChart months={data!.months} />
          </div>
          <div className={styles.rowThree}>
            <Funnel rows={data!.funnel} />
            <FollowUpList overdue={data!.follow_ups.overdue} upcoming={data!.follow_ups.upcoming} />
            <RecentActivity entries={data!.recent_activity} />
          </div>
        </>
      )}
      <DealForm open={adding} onOpenChange={setAdding} />
    </>
  );
}
