import { AppError } from '../errors/AppError';

export const notFound = () => {
	throw new AppError(404, 'Route not found');
};
