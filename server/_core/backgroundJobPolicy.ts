/**
 * Background jobs are production-only by default.
 * An explicit false must override production for scale-to-zero hosts.
 */
export function shouldRunBackgroundJobs(
  nodeEnv = process.env.NODE_ENV,
  explicitFlag = process.env.ENABLE_BACKGROUND_JOBS
): boolean {
  if (explicitFlag === "false") return false;
  return nodeEnv === "production" || explicitFlag === "true";
}
