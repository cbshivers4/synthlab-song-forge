import { Button } from "@/components/ui/button";
import { setScreenSize, useScreenSize } from "@/lib/synclab/screen-size";

export function ScreenSize() {
  const size = useScreenSize();
  return (
    <section className="panel p-3">
      <h2 className="font-semibold">App screen size</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Fit the whole studio to your monitor. Smaller shows more tracks and controls; larger makes
        everything easier to read. This computer only.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          disabled={size <= 75}
          onClick={() => setScreenSize(size - 5)}
          aria-label="Smaller app screen"
        >
          −
        </Button>
        <label className="flex items-center gap-3">
          Size
          <input
            type="range"
            aria-label="App screen size"
            min={75}
            max={150}
            step={5}
            value={size}
            onChange={(e) => setScreenSize(Number(e.target.value))}
          />
          <output className="w-12 font-mono tabular-nums">{size}%</output>
        </label>
        <Button
          variant="outline"
          disabled={size >= 150}
          onClick={() => setScreenSize(size + 5)}
          aria-label="Larger app screen"
        >
          +
        </Button>
        <Button variant="secondary" onClick={() => setScreenSize(100)}>
          Reset to 100%
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Also available in View → App screen size. Timeline zoom remains separate.
      </p>
    </section>
  );
}
