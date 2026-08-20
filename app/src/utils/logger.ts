/* eslint-disable no-console -- centralized dev-only logger */
type LogFn = (...args: unknown[]) => void;

function devOnly(fn: LogFn): LogFn {
  return (...args: unknown[]) => {
    if (__DEV__) {
      fn(...args);
    }
  };
}

export const logger = {
  log: devOnly(console.log.bind(console)),
  warn: devOnly(console.warn.bind(console)),
};
