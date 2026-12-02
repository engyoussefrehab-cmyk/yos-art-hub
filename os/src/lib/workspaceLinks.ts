export function listedStatus(params: URLSearchParams, statuses: Record<string, string>): string | null {
  const status = params.get("status");
  return status && Object.prototype.hasOwnProperty.call(statuses, status) ? status : null;
}

export function withoutParams(params: URLSearchParams, ...keys: string[]): URLSearchParams {
  const remaining = new URLSearchParams(params);
  for (const key of keys) remaining.delete(key);
  return remaining;
}
