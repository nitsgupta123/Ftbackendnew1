import { config } from "dotenv";

// Loaded as the first import of server/index.ts so that modules reading
// process.env at import time (e.g. dashboard-repository) see the real values.
config({ path: ".env.local" });
config();
