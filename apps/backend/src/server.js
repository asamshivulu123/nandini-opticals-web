import app from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => {
  console.log(`[Nandini Opticals API] Running on http://localhost:${env.port} (${env.nodeEnv})`);
});
