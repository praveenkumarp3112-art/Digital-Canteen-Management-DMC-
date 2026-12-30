import dotenv from 'dotenv';

dotenv.config();

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || '';

if (!jwtSecret || jwtSecret.length < 16) {
  if (nodeEnv === 'production') {
    throw new Error('JWT_SECRET must be set and at least 16 characters long in production.');
  }
  console.warn(
    '[config] Warning: JWT_SECRET is missing or short. Set a strong secret in server/.env.'
  );
}

const parsedTaxRate = Number(process.env.TAX_RATE ?? 0);
if (Number.isNaN(parsedTaxRate) || parsedTaxRate < 0 || parsedTaxRate > 0.3) {
  throw new Error('TAX_RATE must be a decimal between 0 and 0.30 (e.g., 0 or 0.05).');
}

export const env = {
  nodeEnv,
  isProd: nodeEnv === 'production',
  port: Number(process.env.PORT || 5000),
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  taxRate: parsedTaxRate,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'digital_canteen',
  },
  jwt: {
    secret: jwtSecret || 'dev_only_fallback_secret_change_me_12345',
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  },
};
