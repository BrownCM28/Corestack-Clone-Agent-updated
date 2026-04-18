import winston from 'winston';

const { combine, timestamp, json, errors } = winston.format;

// Create structured logger with winston
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  defaultMeta: {
    service: 'corestack',
    environment: process.env.NODE_ENV || 'development',
  },
  format: combine(
    timestamp(),
    errors({ stack: true }),
    json()
  ),
  transports: [
    new winston.transports.Console({
      format: combine(
        timestamp(),
        json()
      ),
    }),
  ],
});

// Helper for request context logging
export function createLoggerWithRequest(requestId: string) {
  return logger.child({ requestId });
}

// For CLI scripts, use a simpler format if not in production
if (process.env.NODE_ENV !== 'production') {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      ),
    })
  );
}

export default logger;