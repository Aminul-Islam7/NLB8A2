import { bookingIdParamSchema, createBookingSchema } from './booking.validation';

import { Router } from 'express';
import auth from '../../middleware/auth.middleware';
import { bookingController } from './booking.controller';
import validate from '../../middleware/validate.middleware';

const router = Router();

router.post('/', auth(), validate({ body: createBookingSchema }), bookingController.createBooking);

router.get('/', auth(), bookingController.getMyBookings);

router.patch('/:id/cancel', auth(), validate({ params: bookingIdParamSchema }), bookingController.cancelBooking);

export default router;
