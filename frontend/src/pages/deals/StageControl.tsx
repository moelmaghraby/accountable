import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { api } from "../../api/client";
import { useSave } from "../../api/queries";
import type { Deal } from "../../api/types";
import { STAGE_INFO, STAGES, type Stage } from "../../lib/stages";
import styles from "./StageControl.module.css";

/** Moves the deal to any stage, with the same results as a move on the board (DEAL-3). */
export function StageControl({ deal }: { deal: Deal }) {
  const save = useSave((stage: Stage) => api.patch<Deal>(`/deals/${deal.id}`, { stage }));
  const info = STAGE_INFO[deal.stage];

  function change(value: string) {
    const stage = value as Stage;
    if (stage === deal.stage) return;
    save.mutate(stage, {
      onSuccess: () => toast.success(`Deal moved to ${STAGE_INFO[stage].label}`),
      onError: () => toast.error(`Couldn't move ${deal.name}. Try again.`),
    });
  }

  return (
    <div className={styles.control}>
      <span id="stage-control-label" className={styles.label}>
        Stage
      </span>
      <Select.Root value={deal.stage} onValueChange={change} disabled={save.isPending}>
        <Select.Trigger
          className={styles.trigger}
          aria-labelledby="stage-control-label"
          style={{ background: info.tint, color: info.ink }}
        >
          <span className={styles.dot} style={{ background: info.mark }} aria-hidden />
          <Select.Value />
          <Select.Icon className={styles.icon}>
            <ChevronDown size={16} aria-hidden />
          </Select.Icon>
        </Select.Trigger>
        <Select.Portal>
          <Select.Content className={styles.content} position="popper" sideOffset={4}>
            <Select.Viewport>
              {STAGES.map((stage) => (
                <Select.Item key={stage} value={stage} className={styles.item}>
                  <span
                    className={styles.dot}
                    style={{ background: STAGE_INFO[stage].mark }}
                    aria-hidden
                  />
                  <Select.ItemText>{STAGE_INFO[stage].label}</Select.ItemText>
                  <Select.ItemIndicator className={styles.check}>
                    <Check size={14} aria-hidden />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
