import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ArrowRightLeft } from "lucide-react";
import { memo } from "react";
import type { Deal } from "../../api/types";
import { STAGE_INFO, STAGES, type Stage } from "../../lib/stages";
import styles from "./Pipeline.module.css";

/** The other five stages; choosing one moves the card to the top of that column (PIPE-6). */
export const MoveToMenu = memo(function MoveToMenu({
  deal,
  onMove,
}: {
  deal: Deal;
  onMove: (deal: Deal, stage: Stage) => void;
}) {
  const { name, stage } = deal;
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        className={styles.moveTrigger}
        aria-label={`Move ${name} to another stage`}
      >
        <ArrowRightLeft size={14} aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={styles.menu}
          align="end"
          sideOffset={4}
          // The card leaves this column, so the board puts focus on it in its new place.
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <DropdownMenu.Label className={styles.menuLabel}>Move to</DropdownMenu.Label>
          {STAGES.filter((s) => s !== stage).map((s) => (
            <DropdownMenu.Item key={s} className={styles.menuItem} onSelect={() => onMove(deal, s)}>
              <span className={styles.dot} style={{ background: STAGE_INFO[s].mark }} aria-hidden />
              {STAGE_INFO[s].label}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
});
