import cors from 'cors';
import express, { type Application, type Request, type Response } from 'express';
import { sendResponse } from './utils/sendResponse';
import notFound from './middleware/notFound.middleware';
import globalErrorHandler from './middleware/error.middleware';
import authRouter from './modules/auth/auth.route';
import eventRouter from './modules/event/event.route';

const app: Application = express();

app.use(cors());
app.use(express.json());

app.get('/', (req: Request, res: Response) => {
	sendResponse(res, {
		statusCode: 200,
		message: 'Root',
	});
});

app.use('/api/v1/auth', authRouter);
app.use('/api/v1/events', eventRouter);

app.use(notFound);
app.use(globalErrorHandler);

export default app;
