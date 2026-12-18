export interface StartupCheck {
  label: string;
  run: () => string | Promise<string>;
}

export interface StartupProgress {
  percent: number;
  label: string;
  warnings: string[];
}

/** Percent measures completed checks, never elapsed time or invented file counts. */
export async function runStartupChecks(
  checks: StartupCheck[],
  report: (progress: StartupProgress) => void,
  cancelled: () => boolean = () => false,
) {
  const warnings: string[] = [];
  report({ percent: 0, label: "Starting checks…", warnings: [] });
  for (const [index, check] of checks.entries()) {
    if (cancelled()) return;
    report({
      percent: Math.round((index / checks.length) * 100),
      label: check.label,
      warnings: [...warnings],
    });
    let label: string;
    try {
      label = await check.run();
    } catch {
      label = `${check.label} — unavailable`;
      warnings.push(label);
    }
    if (cancelled()) return;
    report({
      percent: Math.round(((index + 1) / checks.length) * 100),
      label,
      warnings: [...warnings],
    });
  }
}
