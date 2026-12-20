// The store's failure converter, the hook any Temporal application can set.
//
// The Web UI shows a failure's stack trace, and the TypeScript SDK fills it
// from real file paths, so this machine's home directory and checkout
// location would appear on screen and in every published screenshot. This
// keeps each trace as the SDK wrote it and only makes the example's own paths
// relative: `./node_modules/...`, `./fixture/...`, `./workflow-bundle-....js`.
//
// It runs in two places: on the worker for activity failures, and inside the
// workflow sandbox (bundled by bundleWorkflowCode) for workflow and workflow
// task failures. So it imports nothing but @temporalio/common.
import { DefaultFailureConverter } from "@temporalio/common";

// An absolute path up to the example's directory, recognized by what sits
// inside it. Lazy, so it stops at the first such directory in the path. At
// least one directory before it, so an already relative `./fixture/` is left
// alone: the SDK converts a cause through this converter too, so a cause's
// trace can pass through twice.
const EXAMPLE_ROOT = /(?:file:\/\/)?(?:[A-Za-z]:)?(?:[\\/][^\s\\/()'"`:]+)+?[\\/](?=node_modules[\\/]|fixture[\\/]|workflow-bundle-)/g;
// Anything else under a home directory keeps its shape but not its owner.
const HOME = /(?:[\\/]Users|[\\/]home)[\\/][^\s\\/()'"`:]+/g;

/** A stack trace with the example's absolute paths made relative to it. */
export function relativePaths(trace) {
  return trace.replace(EXAMPLE_ROOT, "./").replace(HOME, "~");
}

function scrub(failure) {
  for (let current = failure; current; current = current.cause) {
    if (current.stackTrace) current.stackTrace = relativePaths(current.stackTrace);
  }
  return failure;
}

class StoreFailureConverter extends DefaultFailureConverter {
  errorToFailure(err, payloadConverter, context) {
    return scrub(super.errorToFailure(err, payloadConverter, context));
  }
}

export const failureConverter = new StoreFailureConverter();
