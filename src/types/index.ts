export const USER_ROLE = {
	attendee: 'attendee',
	organizer: 'organizer',
} as const;

export type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];

export type JwtPayload = {
	id: number;
	role: UserRole;
};
