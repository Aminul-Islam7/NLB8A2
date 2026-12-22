import type { NextFunction, Request, Response } from 'express';

import { AppError } from '../errors/AppError.js';
import { ZodError } from 'zod';

const globalErrorHandler = (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
	if (err instanceof AppError) {
		res.status(err.statusCode).json({
			success: false,
			message: err.message,
		});
		return;
	}

	if (err instanceof ZodError) {
		res.status(400).json({
			success: false,
			message: 'Validation Error',
			errors: err.issues.map(issue => ({
				field: issue.path.join('.'),
				message: issue.message,
			})),
		});
		return;
	}

	res.status(500).json({
		success: false,
		message: 'Internal Server Error',
	});
};

export default globalErrorHandler;
