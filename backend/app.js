import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import apiV1Routes from './routes/index.js';
import { AppError } from './utils/appError.js';

const app = express();

app.disable('x-powered-by');
app.use(requestIdMiddleware);

const allowedOrigins = new Set([env.frontendOrigin]);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(
        new AppError('Origin tidak diizinkan oleh kebijakan CORS.', 403, 'CORS_NOT_ALLOWED')
      );
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  })
);

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api/v1', apiV1Routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
