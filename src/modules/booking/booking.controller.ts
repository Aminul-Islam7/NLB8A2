import type { Request, Response } from 'express';

import { AppError } from '../../errors/AppError';
import { bookingService } from './booking.service';
import { sendResponse } from '../../utils/sendResponse';

const createBooking = async (req: Request, res: Response) => {
	const userId = req.user?.id;
	if (!userId) throw new AppError(401, 'Unauthorized');

	const booking = await bookingService.createBookingInDb(userId, req.body);

	sendResponse(res, {
		statusCode: 201,
		message: 'Tickets booked successfully',
		data: booking,
	});
};

const getMyBookings = async (req: Request, res: Response) => {
	const userId = req.user?.id;
	if (!userId) throw new AppError(401, 'Unauthorized');

	const bookings = await bookingService.getUserBookingsFromDb(userId);

	sendResponse(res, {
		statusCode: 200,
		message: 'Bookings retrieved successfully',
		data: bookings,
	});
};

const cancelBooking = async (req: Request, res: Response) => {
	const userId = req.user?.id;
	if (!userId) throw new AppError(401, 'Unauthorized');

	const cancelledBooking = await bookingService.cancelBookingInDb(Number(req.params.id), userId);

	sendResponse(res, {
		statusCode: 200,
		message: 'Booking cancelled successfully',
		data: cancelledBooking,
	});
};

export const bookingController = { createBooking, getMyBookings, cancelBooking };
