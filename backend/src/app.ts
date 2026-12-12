import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { adminRouter } from './routes/admin.routes.ts';
import { authRouter } from './routes/auth.routes.ts';
import { customerRouter } from './routes/customer.routes.ts';
import { customersRouter } from './routes/customers.routes.ts';
import { ordersRouter } from './routes/orders.routes.ts';
import { refundsRouter } from './routes/refunds.routes.ts';
import { chatRouter } from './routes/chat.routes.ts';
import { notificationsRouter } from './routes/notifications.routes.ts';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', service: 'worknoon-auth' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/customer', customerRouter);
  app.use('/api/customers', customersRouter);
  app.use('/api/orders', ordersRouter);
  app.use('/api/refunds', refundsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/notifications', notificationsRouter);

  return app;
}
