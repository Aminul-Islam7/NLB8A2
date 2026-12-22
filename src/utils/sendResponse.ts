import type { Response } from 'express';

type TResponse<T> = {
	statusCode: number;
	message: string;
	data?: T;
};

export const sendResponse = <T>(res: Response, { statusCode, message, data }: TResponse<T>) => {
	res.status(statusCode).json({
		success: true,
		message,
		data,
	});
};
