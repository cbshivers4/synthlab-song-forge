import { useState, type ReactNode } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/**
 * "Save & name" control shared by devices: a button that opens a small name box.
 * (window.prompt is unavailable in the desktop app, so naming always happens in-app.)
 */
export function SaveNamedButton({
  label,
  what,
  defaultName = "",
  onSave,
  iconOnly = false,
  className = "",
  children,
}: {
  /** Button text, e.g. "Save preset" */
  label: string;
  /** What is being named, e.g. "reverb preset" */
  what: string;
  defaultName?: string;
  /** Return false to keep the box open (nothing was saved). */
  onSave: (name: string) => boolean | void;
  iconOnly?: boolean;
  className?: string;
  /** Extra actions under the name box (e.g. delete the selected one). */
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const save = () => {
    const clean = name.trim();
    if (!clean) return;
    if (onSave(clean) !== false) setOpen(false);
  };
  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setName(defaultName);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size={iconOnly ? "icon" : "default"}
          className={`${iconOnly ? "size-11" : "min-h-11 gap-2"} shrink-0 ${className}`}
          title={`${label} — name and keep your own ${what}`}
          aria-label={label}
        >
          <Save className="size-4 shrink-0" />
          {!iconOnly && label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-2 p-3" align="end">
        <p className="text-sm font-semibold text-foreground">{label}</p>
        <input
          autoFocus
          className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
          aria-label={`Name for your ${what}`}
          placeholder={`Name your ${what}`}
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") save();
          }}
        />
        <Button type="button" className="min-h-11 w-full" disabled={!name.trim()} onClick={save}>
          Save
        </Button>
        {children}
        <p className="text-xs text-muted-foreground">
          Saved to your account when you're signed in. Using a name again replaces the older one.
        </p>
      </PopoverContent>
    </Popover>
  );
}
