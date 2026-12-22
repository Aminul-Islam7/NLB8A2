import { loginSchema, signupSchema } from './auth.validation';

import { Router } from 'express';
import { authController } from './auth.controller';
import validate from '../../middleware/validate.middleware';

const router = Router();

router.post('/signup', validate({ body: signupSchema }), authController.signup);
router.post('/login', validate({ body: loginSchema }), authController.login);

export default router;
