# Event Booking API

A minimal REST API built with Node.js, Express, TypeScript, Prisma, MongoDB, and Zod.

## Prerequisites

- Node.js 20.19+ (or 22.12+)
- pnpm
- MongoDB configured as a replica set (MongoDB Atlas clusters are already replica sets)

## Setup

1. Install dependencies:

   ```sh
   pnpm install
   ```

2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your MongoDB connection string. `PORT` defaults to `3000`. For a local MongoDB server, configure a replica set and use its name in the connection string.

3. Sync the Prisma schema to MongoDB and generate the Prisma Client:

   ```sh
   pnpm exec prisma db push
   pnpm prisma:generate
   ```

4. Start the development server:

   ```sh
   pnpm dev
   ```

   For a production build, run `pnpm build` followed by `pnpm start`.

## API

### Create an event

`POST /api/events`

```sh
curl -X POST http://localhost:3000/api/events \
  -H "Content-Type: application/json" \
  -d '{"title":"Community meetup","date":"2027-05-01T18:00:00Z","totalSeats":50}'
```

### List events

`GET /api/events`

```sh
curl http://localhost:3000/api/events
```

Each event includes `bookedSeats` and `remainingSeats`.

### Book a seat

`POST /api/events/:id/book`

```sh
curl -X POST http://localhost:3000/api/events/EVENT_OBJECT_ID/book \
  -H "Content-Type: application/json" \
  -d '{"name":"Taylor Example","email":"taylor@example.com"}'
```

Booking requests atomically reserve a seat by incrementing the event's `bookedSeats` counter only while it is below `totalSeats`. The counter update and booking creation run in one Prisma transaction, so failures roll the reservation back. MongoDB transactions require a replica set. The unique index also prevents one email from booking the same event twice.
