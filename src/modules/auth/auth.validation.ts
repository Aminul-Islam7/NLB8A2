import { USER_ROLE } from '../../types/index';
import { z } from 'zod';

export const signupSchema = z.object({
	name: z.string().trim().min(1, 'Name is required'),
	email: z.email('Invalid email address'),
	password: z.string().min(6, 'Password must be at least 6 characters'),
	role: z.enum(USER_ROLE).default('attendee'),
});

export const loginSchema = z.object({
	email: z.email('Invalid email address'),
	password: z.string().min(1, 'Password is required'),
});

export type SignupPayload = z.infer<typeof signupSchema>;
export type LoginPayload = z.infer<typeof loginSchema>;
