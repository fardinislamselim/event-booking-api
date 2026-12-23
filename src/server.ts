import "dotenv/config";
import { z } from "zod";
import { app } from "./app.js";
import { prisma } from "./lib/prisma.js";

const env = z
  .object({
    DATABASE_URL: z.string().min(1),
    PORT: z.coerce.number().int().positive().default(3000),
  })
  .parse(process.env);

const server = app.listen(env.PORT, () => {
  console.log(`Event Booking API listening on port ${env.PORT}`);
});

const shutdown = () => {
  server.close(() => {
    void prisma.$disconnect().then(() => process.exit(0));
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
