import { AppError } from '../errors/AppError';

const notFound = () => {
	throw new AppError(404, 'Route not found');
};

export default notFound;
