# Flopshot Fantasy

Fantasy golf drafts for a group of friends. Each player drafts 5 golfers from a PGA Tour event field. A golfer can only be drafted once per event. After the event, the lowest cumulative score wins.

## Stack

- Next.js (App Router, TypeScript, Tailwind), deployed on Vercel
- Clerk for auth
- MongoDB for storage
- ESPN's public golf endpoints as the data source (undocumented, so all calls go through `src/lib/espn`)

## Structure

```
src/
  app/                    Routes (App Router)
    rooms/new/            Create a room and pick an event
    rooms/[roomId]/       Room home
    rooms/[roomId]/draft/ Live timed draft (database polling)
    rooms/[roomId]/standings/  Scores for the group
  components/             Shared UI components
  lib/
    espn/                 ESPN client and response types (only place that calls ESPN)
    db/                   MongoDB client
    scoring/              Score and standings calculations
    draft/                Draft turn order and pick rules
  models/                 Document shapes for MongoDB collections
```

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values.
3. `npm run dev`
