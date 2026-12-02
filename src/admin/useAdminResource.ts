import { useEffect, useState } from "react";

export function useAdminResource<T>(load: () => Promise<T>, enabled = true, revision?: string) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setFailed(false);
    setData(null);
    load().then(
      (value) => {
        if (active) setData(value);
      },
      () => {
        if (active) setFailed(true);
      },
    );
    return () => {
      active = false;
    };
  }, [load, enabled, attempt, revision]);

  return { data, failed, retry: () => setAttempt((current) => current + 1) };
}
