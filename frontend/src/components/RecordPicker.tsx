import * as Popover from "@radix-ui/react-popover";
import { Command } from "cmdk";
import { Check, ChevronsUpDown } from "lucide-react";
import { useMemo, useState, type Ref } from "react";
import type { Ref as RecordRef } from "../api/types";
import styles from "./RecordPicker.module.css";

interface RecordPickerProps {
  id: string;
  /** "organization" or "contact", for the search box and empty text. */
  noun: string;
  value: number | null;
  onChange: (value: number | null) => void;
  options: RecordRef[];
  /** A group listed first, such as the chosen organization's contacts. */
  preferred?: { label: string; ids: number[] };
  othersLabel?: string;
  invalid?: boolean;
  describedBy?: string;
  onBlur?: () => void;
  /** The trigger button, so a form can move focus to it. */
  ref?: Ref<HTMLButtonElement>;
}

function filter(_value: string, search: string, keywords?: string[]) {
  return (keywords ?? []).join(" ").toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0;
}

/** A searchable picker for a link to another record, with a "None" option (FORM-3). */
export function RecordPicker({
  id,
  noun,
  value,
  onChange,
  options,
  preferred,
  othersLabel,
  invalid,
  describedBy,
  onBlur,
  ref,
}: RecordPickerProps) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.id === value) ?? null;
  const [first, rest] = useMemo(() => {
    if (!preferred || preferred.ids.length === 0) return [[], options];
    const ids = new Set(preferred.ids);
    return [options.filter((o) => ids.has(o.id)), options.filter((o) => !ids.has(o.id))];
  }, [options, preferred]);

  function choose(next: number | null) {
    onChange(next);
    setOpen(false);
  }

  function item(option: RecordRef) {
    return (
      <Command.Item
        key={option.id}
        value={String(option.id)}
        keywords={[option.name]}
        onSelect={() => choose(option.id)}
        className={styles.item}
      >
        <span className={styles.itemName}>{option.name}</span>
        {option.id === value && <Check size={16} aria-hidden />}
      </Command.Item>
    );
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onBlur?.();
      }}
    >
      <Popover.Trigger asChild>
        <button
          ref={ref}
          type="button"
          id={id}
          className={styles.trigger}
          aria-labelledby={`${id}-label ${id}`}
          // Buttons can't take aria-invalid; the error is read out through aria-describedby.
          data-invalid={invalid || undefined}
          aria-describedby={describedBy}
        >
          <span className={selected ? undefined : styles.none}>
            {selected ? selected.name : "None"}
          </span>
          <ChevronsUpDown size={16} aria-hidden className={styles.chevron} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={styles.content} align="start" sideOffset={4}>
          <Command filter={filter} label={`Search ${noun}s`} loop>
            <Command.Input className={styles.search} placeholder={`Search ${noun}s`} />
            <Command.List className={styles.list}>
              <Command.Empty className={styles.empty}>No {noun}s match.</Command.Empty>
              <Command.Item
                value="none"
                keywords={["None"]}
                onSelect={() => choose(null)}
                className={styles.item}
              >
                <span className={`${styles.itemName} ${styles.none}`}>None</span>
                {value === null && <Check size={16} aria-hidden />}
              </Command.Item>
              {first.length > 0 && (
                <Command.Group heading={preferred!.label} className={styles.group}>
                  {first.map(item)}
                </Command.Group>
              )}
              <Command.Group
                heading={first.length > 0 ? othersLabel : undefined}
                className={styles.group}
              >
                {rest.map(item)}
              </Command.Group>
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
