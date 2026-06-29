import Bookmark from "../models/Bookmark.js";
import Question from "../models/Question.js";
import Answer from "../models/Answer.js";
import { createAppError } from "../utils/createAppError.js";

export const addBookmarkService = async (questionId, userId) => {
  const question = await Question.findById(questionId);
  if (!question) {
    throw createAppError("Question not found", 404);
  }

  try {
    await Bookmark.create({ user: userId, question: questionId });
  } catch (error) {
    // Duplicate key -> already bookmarked; treat as success (idempotent).
    if (error.code !== 11000) {
      throw error;
    }
  }

  return { questionId, bookmarked: true };
};

export const removeBookmarkService = async (questionId, userId) => {
  // Idempotent: deleting a bookmark that does not exist is not an error.
  await Bookmark.deleteOne({ user: userId, question: questionId });

  return { questionId, bookmarked: false };
};

export const getBookmarkedQuestionsService = async (userId) => {
  const bookmarks = await Bookmark.find({ user: userId })
    .sort({ createdAt: -1 })
    .populate({
      path: "question",
      populate: [
        { path: "author", select: "name" },
        { path: "tags" },
      ],
    });

  // Attach answerCount to each question (matches getAllQuestionsService shape),
  // and drop bookmarks whose question has since been deleted.
  const questions = await Promise.all(
    bookmarks
      .filter((b) => b.question)
      .map(async (b) => {
        const question = b.question.toObject();
        question.answerCount = await Answer.countDocuments({
          questionId: question._id,
        });
        return question;
      }),
  );

  return questions;
};

export const getBookmarkedIdsService = async (userId) => {
  const bookmarks = await Bookmark.find({ user: userId })
    .select("question")
    .lean();

  return bookmarks.map((b) => b.question.toString());
};
