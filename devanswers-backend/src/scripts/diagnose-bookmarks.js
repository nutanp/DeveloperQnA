// Diagnostic: inspect the Bookmark collection's indexes and per-user counts.
// Run from devanswers-backend/:  node src/scripts/diagnose-bookmarks.js
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Bookmark from '../models/Bookmark.js';
import User from '../models/User.js';

dotenv.config();

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB\n');

  // 1) Indexes on the bookmarks collection.
  //    Expected: _id_  and  user_1_question_1 (unique).
  //    A lone "user_1" UNIQUE index here is the bug — it caps each user at one bookmark.
  const indexes = await Bookmark.collection.indexes();
  console.log('Bookmark collection indexes:');
  for (const idx of indexes) {
    console.log(`  ${idx.name}  key=${JSON.stringify(idx.key)}  unique=${!!idx.unique}`);
  }

  // 2) Totals and per-user breakdown.
  const total = await Bookmark.countDocuments();
  console.log(`\nTotal bookmark documents: ${total}`);

  const byUser = await Bookmark.aggregate([
    { $group: { _id: '$user', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
  ]);
  console.log('\nBookmarks per user:');
  for (const row of byUser) {
    const user = await User.findById(row._id).select('name email').lean();
    console.log(`  ${user?.name || row._id} <${user?.email || 'unknown'}>: ${row.count}`);
  }

  await mongoose.disconnect();
  console.log('\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
