/** Runs one job for each key at a time, so two people never pay for the same audio or download. */
export const shareWork = <Value>() => {
  const running = new Map<string, Promise<Value>>();
  return (key: string, work: () => Promise<Value>) => {
    const existing = running.get(key);
    if (existing) {
      return existing;
    }
    const started = work().finally(() => running.delete(key));
    running.set(key, started);
    return started;
  };
};
