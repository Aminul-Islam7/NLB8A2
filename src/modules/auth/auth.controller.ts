import type { Request, Response } from 'express';

import { authService } from './auth.service';
import { sendResponse } from '../../utils/sendResponse';

const signup = async (req: Request, res: Response) => {
	const user = await authService.insertUserIntoDb(req.body);

	sendResponse(res, {
		statusCode: 201,
		message: 'User registered successfully',
		data: user,
	});
};

const login = async (req: Request, res: Response) => {
	const result = await authService.generateLoginToken(req.body);

	sendResponse(res, {
		statusCode: 200,
		message: 'Login successful',
		data: result,
	});
};

export const authController = { signup, login };
