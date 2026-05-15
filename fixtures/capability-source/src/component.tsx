export function Component() {
  const controller = new AbortController();
  const observer = new ResizeObserver(() => undefined);
  return controller.signal.aborted || Boolean(observer);
}
