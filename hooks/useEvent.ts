import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * A callback with a stable identity that always sees the latest props and
 * state. Lets memoized children take handlers without re-rendering each time
 * the parent does. Only call it from events, never during render.
 */
export function useEvent<Args extends unknown[], Result>(handler: (...args: Args) => Result) {
  const latest = useRef(handler);
  useLayoutEffect(() => {
    latest.current = handler;
  });
  return useCallback((...args: Args) => latest.current(...args), []);
}
