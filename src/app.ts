import express, { type ErrorRequestHandler } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { eventRoutes } from "./routes/event.routes.js";
import { AppError } from "./utils/app-error.js";

const app = express();

app.use(express.json());
app.use("/api/events", eventRoutes);
app.use((_req, _res, next) => {
  next(new AppError(404, "Route not found."));
});

const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Validation failed.",
      errors: error.flatten().fieldErrors,
    });
    return;
  }

  if (
    error instanceof SyntaxError &&
    "status" in error &&
    error.status === 400
  ) {
    res.status(400).json({ message: "Invalid JSON body." });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({ message: error.message });
    return;
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    res.status(409).json({
      message: "This email has already booked this event.",
    });
    return;
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  ) {
    res.status(409).json({
      message: "Booking could not be completed due to concurrent requests. Please retry.",
    });
    return;
  }

  console.error(error);
  res.status(500).json({ message: "Internal server error." });
};

app.use(errorHandler);

export { app };
