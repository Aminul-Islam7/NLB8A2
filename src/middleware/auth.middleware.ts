import type { NextFunction, Request, Response } from 'express';

import { AppError } from '../errors/AppError';
import type { UserRole } from '../types';
import env from '../config/env';
import jwt, { type JwtPayload } from 'jsonwebtoken';

const auth = (...allowedRoles: UserRole[]) => {
	return async (req: Request, _res: Response, next: NextFunction) => {
		const authHeader = req.headers.authorization;

		if (!authHeader) throw new AppError(401, 'Unauthorized');

		const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;

		if (!token) throw new AppError(401, 'Unauthorized');

		let decoded: JwtPayload;
		try {
			decoded = jwt.verify(token, env.jwt_secret) as JwtPayload;
		} catch {
			throw new AppError(401, 'Invalid or Expired Token');
		}

		if (allowedRoles.length > 0 && !allowedRoles.includes(decoded.role)) throw new AppError(403, 'Forbidden');

		req.user = decoded;

		next();
	};
};

export default auth;
