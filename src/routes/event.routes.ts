import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/app-error.js";

const router = Router();

const createEventSchema = z.object({
  title: z.string().trim().min(1),
  date: z.string().datetime({ offset: true }).transform((value) => new Date(value)),
  totalSeats: z.number().int().positive(),
});

const createBookingSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
});

const eventIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid event ID.");

router.post("/", async (req, res) => {
  const input = createEventSchema.parse(req.body);
  const event = await prisma.event.create({ data: input });

  res.status(201).json(event);
});

router.get("/", async (_req, res) => {
  const events = await prisma.event.findMany({
    orderBy: { date: "asc" },
  });

  res.status(200).json(
    events.map((event) => ({
      ...event,
      remainingSeats: Math.max(event.totalSeats - event.bookedSeats, 0),
    })),
  );
});

router.post("/:id/book", async (req, res) => {
  const eventId = eventIdSchema.parse(req.params.id);
  const input = createBookingSchema.parse(req.body);

  const booking = await createBookingWithRetry(eventId, input);

  res.status(201).json(booking);
});

async function createBookingWithRetry(
  eventId: string,
  input: z.infer<typeof createBookingSchema>,
) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await prisma.$transaction(async (tx) => {
        const event = await tx.event.findUnique({ where: { id: eventId } });
        if (!event) {
          throw new AppError(404, "Event not found.");
        }

        const existingBooking = await tx.booking.findUnique({
          where: { eventId_email: { eventId, email: input.email } },
        });
        if (existingBooking) {
          throw new AppError(409, "This email has already booked this event.");
        }

        const reservation = await tx.event.updateMany({
          where: { id: eventId, bookedSeats: { lt: event.totalSeats } },
          data: { bookedSeats: { increment: 1 } },
        });
        if (reservation.count === 0) {
          const currentEvent = await tx.event.findUnique({
            where: { id: eventId },
          });
          if (!currentEvent) {
            throw new AppError(404, "Event not found.");
          }
          throw new AppError(409, "All seats for this event are full.");
        }

        return tx.booking.create({
          data: { ...input, eventId },
        });
      });
    } catch (error) {
      if (!isTransactionConflict(error) || attempt >= 2) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }
}

function isTransactionConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

export { router as eventRoutes };
