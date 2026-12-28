import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  clockDate,
  clockOffset,
  onClockChange,
  selectedClockOffset,
  setClockOffset,
} from "@/lib/synclab/device-clock";
import { DeviceClock } from "./DeviceClock";

export function ClockSettings() {
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [custom, setCustom] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const refresh = () => {
      const offset = clockOffset();
      const value = clockDate(Date.now(), offset);
      const pad = (n: number) => String(n).padStart(2, "0");
      setDate(`${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`);
      setTime(`${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`);
      setCustom(offset !== 0);
    };
    refresh();
    return onClockChange(refresh);
  }, []);
  return (
    <section className="space-y-4" aria-label="Date and time settings">
      <h3 className="text-lg font-bold">Date &amp; time</h3>
      <p className="text-sm text-muted-foreground">
        Set the date and time shown in SYNCLAB. This changes only the displayed clock on this
        device—not your device settings, song timing, recordings or account dates.
      </p>
      <DeviceClock />
      <p className="text-sm font-semibold">
        {custom ? "Using your custom date and time" : "Using device date and time"}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-2 text-sm font-semibold">
          Date
          <Input
            aria-label="Clock date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="min-h-11"
          />
        </label>
        <label className="space-y-2 text-sm font-semibold">
          Time
          <Input
            aria-label="Clock time"
            type="time"
            step="1"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="min-h-11"
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          className="min-h-11"
          onClick={() => {
            const offset = selectedClockOffset(date, time, Date.now());
            if (offset === null) {
              setMessage("Choose a valid date and time.");
              return;
            }
            setClockOffset(offset);
            setMessage(
              "Date and time set. The clock keeps running and is remembered on this device.",
            );
          }}
        >
          Set date and time
        </Button>
        <Button
          variant="outline"
          className="min-h-11"
          onClick={() => {
            setClockOffset(0);
            setMessage("Clock reset to your device date and time.");
          }}
        >
          Use device date and time
        </Button>
      </div>
      <p role="status" className="text-sm">
        {message}
      </p>
    </section>
  );
}
