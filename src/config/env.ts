import dotenv from 'dotenv';
import path from 'path';

dotenv.config({
	path: path.join(process.cwd(), '.env'),
});

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing');
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing');

const env = {
	port: Number(process.env.PORT) || 5000,
	database_url: process.env.DATABASE_URL,
	jwt_secret: process.env.JWT_SECRET,
	jwt_expires_in: process.env.JWT_EXPIRES_IN || '7d',
};

export default env;
