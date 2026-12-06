import { ArrowLeft } from "lucide-react";
import { ButtonLink } from "../components/Button";
import { usePageTitle } from "../components/PageHeader";
import styles from "./NotFoundPage.module.css";

/** An unknown address or a deleted record (APP-2). */
export function NotFoundPage() {
  usePageTitle("Not found");
  return (
    <div className={styles.page}>
      <h1>Not found</h1>
      <p className={styles.accent}>There's nothing at this address. It may have been deleted.</p>
      <ButtonLink to="/" variant="secondary" icon={ArrowLeft}>
        Go to the dashboard
      </ButtonLink>
    </div>
  );
}
