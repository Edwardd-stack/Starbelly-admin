import mongoose from "mongoose";

/**
 * Daily reset of the public demo.
 * `npm run demo:snapshot` stores the current data as the "clean" state.
 * Every day the app copies that state back, so whatever visitors did with the
 * demo accounts (orders, bookings, points, likes, sign-ups) disappears.
 * Sessions are not touched, so nobody is logged out by the reset.
 * Runs only when DEMO_RESET=true (set on Render), never in local development.
 */
const META = "demo_meta";
const SKIP = new Set(["sessions", META]);
const snapshotName = (name: string) => `demo_snapshot_${name}`;

const db = () => {
  const database = mongoose.connection.db;
  if (!database) throw new Error("MongoDB is not connected");
  return database;
};

/** Collections of every registered model: members, products, orders, ... */
const demoCollections = () =>
  [...new Set(Object.values(mongoose.models).map((model) => model.collection.name))].filter(
    (name) => !SKIP.has(name) && !name.startsWith("demo_snapshot_"),
  );

export const saveDemoSnapshot = async (): Promise<string[]> => {
  const names = demoCollections();
  for (const name of names) {
    const docs = await db().collection(name).find().toArray();
    const snap = db().collection(snapshotName(name));
    await snap.deleteMany({});
    if (docs.length) await snap.insertMany(docs);
  }
  await db()
    .collection(META)
    .updateOne({ _id: "snapshot" as never }, { $set: { savedAt: new Date(), collections: names } }, { upsert: true });
  return names;
};

/** Copies the snapshot back in one transaction: if anything fails, the old data stays. */
export const resetDemoData = async (): Promise<boolean> => {
  const meta = await db().collection(META).findOne({ _id: "snapshot" as never });
  if (!meta) {
    console.log("demoReset: no snapshot yet — run `npm run demo:snapshot` once");
    return false;
  }
  const names: string[] = meta.collections;
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      for (const name of names) {
        const docs = await db().collection(snapshotName(name)).find({}, { session }).toArray();
        await db().collection(name).deleteMany({}, { session });
        if (docs.length) await db().collection(name).insertMany(docs, { session });
      }
    });
  } finally {
    await session.endSession();
  }
  await db()
    .collection(META)
    .updateOne({ _id: "lastReset" as never }, { $set: { at: new Date() } }, { upsert: true });
  return true;
};

const DAY = 24 * 60 * 60 * 1000;
const RESET_HOUR_UTC = 20; // 05:00 KST

const msUntilNextReset = (now = new Date()) => {
  const next = new Date(now);
  next.setUTCHours(RESET_HOUR_UTC, 0, 0, 0);
  if (next <= now) next.setUTCDate(next.getUTCDate() + 1);
  return next.getTime() - now.getTime();
};

export const startDailyDemoReset = () => {
  if (process.env.DEMO_RESET !== "true") return;

  const run = async () => {
    try {
      if (await resetDemoData()) console.info("demoReset: demo data restored");
    } catch (err) {
      console.log("demoReset: failed", (err as Error).message);
    }
  };
  const schedule = () => setTimeout(() => run().finally(schedule), msUntilNextReset()).unref();

  // A free Render server may sleep through 05:00 — catch up after waking if the last reset is old.
  db()
    .collection(META)
    .findOne({ _id: "lastReset" as never })
    .then((last) => {
      if (!last || Date.now() - new Date(last.at).getTime() > DAY) return run();
    })
    .catch((err) => console.log("demoReset: check failed", (err as Error).message));

  schedule();
  console.info("demoReset: daily reset at 05:00 KST");
};
