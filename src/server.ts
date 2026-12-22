import app from './app';
import env from './config/env';
import { initDB } from './db';

const main = async () => {
	await initDB();

	app.listen(env.port, () => {
		console.log(`The Express server is running on port ${env.port}`);
	});
};

main();
