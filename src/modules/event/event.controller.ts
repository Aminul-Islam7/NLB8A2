import type { Request, Response } from 'express';

import { AppError } from '../../errors/AppError';
import { eventService } from './event.service';
import { sendResponse } from '../../utils/sendResponse';

const createEvent = async (req: Request, res: Response) => {
	const userId = req.user?.id;
	if (!userId) throw new AppError(401, 'Unauthorized');

	const event = await eventService.insertEventIntoDb(userId, req.body);

	sendResponse(res, {
		statusCode: 201,
		message: 'Event created successfully',
		data: event,
	});
};

const getEvents = async (req: Request, res: Response) => {
	const search = typeof req.query.search === 'string' ? req.query.search : undefined;
	const events = await eventService.getEventsFromDb(search);

	sendResponse(res, {
		statusCode: 200,
		message: 'Events retrieved successfully',
		data: events,
	});
};

const getSingleEvent = async (req: Request, res: Response) => {
	const events = await eventService.getEventFromDbById(Number(req.params.id));

	sendResponse(res, {
		statusCode: 200,
		message: 'Event retrieved successfully',
		data: events,
	});
};

const updateEvent = async (req: Request, res: Response) => {
	const userId = req.user?.id;
	if (!userId) throw new AppError(401, 'Unauthorized');

	const updatedEvent = await eventService.updateEventInDb(Number(req.params.id), userId, req.body);

	sendResponse(res, {
		statusCode: 200,
		message: 'Event updated successfully',
		data: updatedEvent,
	});
};

const deleteEvent = async (req: Request, res: Response) => {
	const userId = req.user?.id;
	if (!userId) throw new AppError(401, 'Unauthorized');

	await eventService.deleteEventFromDb(Number(req.params.id), userId);

	sendResponse(res, {
		statusCode: 200,
		message: 'Event deleted successfully',
		data: null,
	});
};

export const eventController = { createEvent, getEvents, getSingleEvent, updateEvent, deleteEvent };
