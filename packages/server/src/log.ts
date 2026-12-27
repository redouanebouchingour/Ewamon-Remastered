/**
 * §30.10.1 — pino root logger. `pino-pretty` only in development. Never logged: passwords, tokens, refresh
 * tokens, emails, chat text (see the redact list), and of a request neither the address it came from nor what its URL says
 * about people (`/players/:username`, never whose): the route is enough to find a fault with, and the privacy page says so.
 */
import pino from 'pino';
import type { DestinationStream, Logger, LoggerOptions } from 'pino';
import type { Env } from './env';

export type { Logger };

/** What the log keeps of a request. */
export function requestLine(req: { readonly method?: string; readonly url?: string; readonly routeOptions?: { readonly url?: string | undefined } }): { method: string | undefined; route: string } {
  return { method: req.method, route: req.routeOptions?.url ?? (req.url ?? '').split('?')[0]!.split('/').slice(0, 2).join('/') };
}

export function createLogger(env: Pick<Env, 'LOG_LEVEL' | 'NODE_ENV'>, base: Record<string, unknown> = {}, to?: DestinationStream): Logger {
  const options: LoggerOptions = {
    level: env.LOG_LEVEL,
    base: { pid: process.pid, ...base },
    serializers: { req: requestLine },
    redact: {
      paths: ['password', 'passwordHash', 'refresh', 'access', 'token', 'email', 'text', '*.password', '*.refresh', '*.access', '*.email', 'req.headers.authorization'],
      censor: '[redacted]',
    },
    ...(env.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty', options: { colorize: true } } } : {}),
  };
  return to === undefined ? pino(options) : pino(options, to);
}

/** A logger that discards everything (tests that do not care). */
export function silentLogger(): Logger {
  return pino({ level: 'silent' });
}
