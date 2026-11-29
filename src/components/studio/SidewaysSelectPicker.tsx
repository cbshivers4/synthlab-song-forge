import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  SIDEWAYS_SELECT_EVENT,
  chooseSelectValue,
  installSidewaysSelect,
  readSelectChoices,
  selectTitle,
  type SelectChoice,
} from "@/lib/synclab/sideways-select";

interface Open {
  select: HTMLSelectElement;
  title: string;
  value: string;
  choices: SelectChoice[];
}

/**
 * Sideways phone: every built-in drop-down list opens here instead of in the phone's own upright
 * list, so menus are turned the same way as the rest of the app. Mounted once in the root layout.
 */
export function SidewaysSelectPicker() {
  const [open, setOpen] = useState<Open | null>(null);
  useEffect(() => {
    const release = installSidewaysSelect();
    const onOpen = (event: Event) => {
      const select = (event as CustomEvent<HTMLSelectElement>).detail;
      setOpen({
        select,
        title: selectTitle(select),
        value: select.value,
        choices: readSelectChoices(select),
      });
    };
    window.addEventListener(SIDEWAYS_SELECT_EVENT, onOpen);
    return () => {
      release();
      window.removeEventListener(SIDEWAYS_SELECT_EVENT, onOpen);
    };
  }, []);

  const groups: { name: string | null; items: SelectChoice[] }[] = [];
  for (const choice of open?.choices ?? []) {
    const last = groups[groups.length - 1];
    if (last && last.name === choice.group) last.items.push(choice);
    else groups.push({ name: choice.group, items: [choice] });
  }

  return (
    <Dialog open={!!open} onOpenChange={(next) => !next && setOpen(null)}>
      <DialogContent className="sideways-select-picker flex max-h-[88dvh] w-[min(96vw,640px)] max-w-[96vw] flex-col gap-2 overflow-hidden p-3">
        <DialogHeader className="space-y-0 pr-10">
          <DialogTitle className="truncate font-mono text-sm uppercase tracking-wider">
            {open?.title ?? "Choose"}
          </DialogTitle>
          <DialogDescription className="sr-only">Tap a choice to pick it</DialogDescription>
        </DialogHeader>
        <div
          role="listbox"
          aria-label={open?.title ?? "Choose"}
          className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain pr-1"
        >
          {groups.map((group, index) => (
            <div key={`${group.name ?? ""}-${index}`}>
              {group.name && (
                <p className="mb-1 font-mono text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                  {group.name}
                </p>
              )}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(132px,1fr))] gap-1.5">
                {group.items.map((choice) => {
                  const on = choice.value === open?.value;
                  return (
                    <button
                      key={choice.value}
                      type="button"
                      role="option"
                      aria-selected={on}
                      disabled={choice.disabled}
                      onClick={() => {
                        if (open) chooseSelectValue(open.select, choice.value);
                        setOpen(null);
                      }}
                      className={`min-h-11 rounded-md border px-2 text-left text-sm leading-tight [overflow-wrap:anywhere] disabled:opacity-40 ${
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-surface text-foreground"
                      }`}
                    >
                      {choice.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
