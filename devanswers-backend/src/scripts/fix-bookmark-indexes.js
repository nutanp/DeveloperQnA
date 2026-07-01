// One-off fix: reconcile the bookmarks collection's indexes with the schema,
// dropping stale leftovers (e.g. a unique user_1_thread_1 from an old schema)
// that wrongly cap each user at a single bookmark.
// Run from devanswers-backend/:  node src/scripts/fix-bookmark-indexes.js
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Bookmark from '../models/Bookmark.js';

dotenv.config();

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB\n');

  console.log('Before:');
  for (const idx of await Bookmark.collection.indexes()) {
    console.log(`  ${idx.name}  key=${JSON.stringify(idx.key)}  unique=${!!idx.unique}`);
  }

  // syncIndexes drops indexes not defined on the schema and builds the ones that are.
  await Bookmark.syncIndexes();

  console.log('\nAfter:');
  for (const idx of await Bookmark.collection.indexes()) {
    console.log(`  ${idx.name}  key=${JSON.stringify(idx.key)}  unique=${!!idx.unique}`);
  }

  await mongoose.disconnect();
  console.log('\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
