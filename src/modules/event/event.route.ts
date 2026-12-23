import { createEventSchema, eventIdParamSchema, updateEventSchema } from './event.validation';

import { Router } from 'express';
import { USER_ROLE } from '../../types';
import auth from '../../middleware/auth.middleware';
import { eventController } from './event.controller';
import validate from '../../middleware/validate.middleware';

const router = Router();

router.post('/', auth(USER_ROLE.organizer), validate({ body: createEventSchema }), eventController.createEvent);

router.get('/', eventController.getEvents);

router.get('/:id', validate({ params: eventIdParamSchema }), eventController.getSingleEvent);

router.patch('/:id', auth(), validate({ params: eventIdParamSchema, body: updateEventSchema }), eventController.updateEvent);

router.delete('/:id', auth(), validate({ params: eventIdParamSchema }), eventController.deleteEvent);

export default router;
