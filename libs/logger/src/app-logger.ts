import pino from 'pino';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const pinoInstance = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  transport: IS_PRODUCTION
    ? undefined
    : {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
});

export interface LogContext {
  [key: string]: unknown;
}

export class AppLogger {
  private readonly child: pino.Logger;

  constructor(context: string) {
    this.child = pinoInstance.child({ context });
  }

  log(message: string, data?: LogContext): void {
    this.child.info(data ?? {}, message);
  }

  info(message: string, data?: LogContext): void {
    this.child.info(data ?? {}, message);
  }

  warn(message: string, data?: LogContext): void {
    this.child.warn(data ?? {}, message);
  }

  error(message: string, data?: LogContext): void {
    this.child.error(data ?? {}, message);
  }

  debug(message: string, data?: LogContext): void {
    this.child.debug(data ?? {}, message);
  }
}

export function createLogger(context: string): AppLogger {
  return new AppLogger(context);
}
