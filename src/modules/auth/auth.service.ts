import type { LoginPayload, SignupPayload } from './auth.validation';

import { AppError } from '../../errors/AppError';
import bcrypt from 'bcrypt';
import env from '../../config/env';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { pool } from '../../db';

const insertUserIntoDb = async ({ name, email, password, role }: SignupPayload) => {
	const existingUser = await pool.query(
		`--sql
		SELECT id FROM users WHERE email=$1
	`,
		[email],
	);

	if (existingUser.rows.length) throw new AppError(409, 'Email already registered');

	const hashedPassword = await bcrypt.hash(password, 10);

	const result = await pool.query(
		`--sql
		INSERT INTO users (name, email, password, role)
		VALUES ($1, $2, $3, $4)
		RETURNING *
	`,
		[name, email, hashedPassword, role],
	);

	delete result.rows[0].password;
	return result.rows[0];
};

const generateLoginToken = async ({ email, password }: LoginPayload) => {
	const result = await pool.query(
		`--sql
		SELECT id, name, email, password, role
		FROM users
		WHERE email = $1
	`,
		[email],
	);

	const user = result.rows[0];
	if (!user) throw new AppError(401, 'Invalid email or password');

	const passwordMatched = await bcrypt.compare(password, user.password);
	if (!passwordMatched) throw new AppError(401, 'Invalid email or password');

	const jwtPayload = {
		id: user.id,
		role: user.role,
	};

	const token = jwt.sign(jwtPayload, env.jwt_secret, { expiresIn: env.jwt_expires_in } as SignOptions);

	return {
		token,
		user: {
			name: user.name,
			email: user.email,
			...jwtPayload,
		},
	};
};

export const authService = { insertUserIntoDb, generateLoginToken };
