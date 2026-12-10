// `attest exec` ends with one line per run it produced: "run run_<id>: passed".
// Reading the IDs from this invocation's own output, rather than from what
// appeared under .attest/runs meanwhile, keeps a run started from another
// terminal out of what `export` freezes.
const RUN_LINE = /^run (run_[A-Za-z0-9_-]+): /;

/** The run IDs `attest exec` reported in `output`, in the order it printed them. */
export function runIds(output) {
  const ids = [];
  for (const line of output.split(/\r?\n/)) {
    const id = line.match(RUN_LINE)?.[1];
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}
