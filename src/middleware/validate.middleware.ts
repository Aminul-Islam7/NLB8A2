import type { NextFunction, Request, Response } from 'express';

import type { z } from 'zod';

type ValidationSchemas = {
	body?: z.ZodType;
	params?: z.ZodType;
	query?: z.ZodType;
};

const validate = (schemas: ValidationSchemas) => {
	return (req: Request, _res: Response, next: NextFunction) => {
		if (schemas.body) req.body = schemas.body.parse(req.body);
		if (schemas.params) schemas.params.parse(req.params);
		if (schemas.query) schemas.query.parse(req.query);
		next();
	};
};

export default validate;
