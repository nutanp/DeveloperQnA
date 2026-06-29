import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  addBookmarkService,
  removeBookmarkService,
  getBookmarkedQuestionsService,
  getBookmarkedIdsService,
} from "../../../src/services/bookmarkService.js";
import Bookmark from "../../../src/models/Bookmark.js";
import Question from "../../../src/models/Question.js";
import Answer from "../../../src/models/Answer.js";

vi.mock("../../../src/models/Bookmark.js");
vi.mock("../../../src/models/Question.js");
vi.mock("../../../src/models/Answer.js");

describe("bookmarkService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("addBookmarkService", () => {
    it("creates a bookmark and reports it saved", async () => {
      Question.findById = vi.fn().mockResolvedValue({ _id: "q1" });
      Bookmark.create = vi.fn().mockResolvedValue({ _id: "b1" });

      const result = await addBookmarkService("q1", "u1");

      expect(Bookmark.create).toHaveBeenCalledWith({ user: "u1", question: "q1" });
      expect(result).toEqual({ questionId: "q1", bookmarked: true });
    });

    it("throws 404 when the question does not exist", async () => {
      Question.findById = vi.fn().mockResolvedValue(null);
      Bookmark.create = vi.fn();

      await expect(addBookmarkService("missing", "u1")).rejects.toMatchObject({
        statusCode: 404,
      });
      expect(Bookmark.create).not.toHaveBeenCalled();
    });

    it("is idempotent: swallows duplicate-key errors", async () => {
      Question.findById = vi.fn().mockResolvedValue({ _id: "q1" });
      Bookmark.create = vi.fn().mockRejectedValue({ code: 11000 });

      const result = await addBookmarkService("q1", "u1");

      expect(result).toEqual({ questionId: "q1", bookmarked: true });
    });

    it("rethrows non-duplicate errors", async () => {
      Question.findById = vi.fn().mockResolvedValue({ _id: "q1" });
      Bookmark.create = vi.fn().mockRejectedValue(new Error("db down"));

      await expect(addBookmarkService("q1", "u1")).rejects.toThrow("db down");
    });
  });

  describe("removeBookmarkService", () => {
    it("deletes the bookmark and reports it unsaved", async () => {
      Bookmark.deleteOne = vi.fn().mockResolvedValue({ deletedCount: 1 });

      const result = await removeBookmarkService("q1", "u1");

      expect(Bookmark.deleteOne).toHaveBeenCalledWith({ user: "u1", question: "q1" });
      expect(result).toEqual({ questionId: "q1", bookmarked: false });
    });

    it("is idempotent when nothing was bookmarked", async () => {
      Bookmark.deleteOne = vi.fn().mockResolvedValue({ deletedCount: 0 });

      const result = await removeBookmarkService("q1", "u1");

      expect(result).toEqual({ questionId: "q1", bookmarked: false });
    });
  });

  describe("getBookmarkedQuestionsService", () => {
    it("returns populated questions with answerCount, dropping deleted ones", async () => {
      const bookmarks = [
        { question: { toObject: () => ({ _id: "q1", title: "Q1" }) } },
        { question: null }, // question since deleted
      ];
      Bookmark.find = vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          populate: vi.fn().mockResolvedValue(bookmarks),
        }),
      });
      Answer.countDocuments = vi.fn().mockResolvedValue(2);

      const result = await getBookmarkedQuestionsService("u1");

      expect(Bookmark.find).toHaveBeenCalledWith({ user: "u1" });
      expect(result).toEqual([{ _id: "q1", title: "Q1", answerCount: 2 }]);
    });
  });

  describe("getBookmarkedIdsService", () => {
    it("returns the question ids as strings", async () => {
      Bookmark.find = vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          lean: vi.fn().mockResolvedValue([
            { question: { toString: () => "q1" } },
            { question: { toString: () => "q2" } },
          ]),
        }),
      });

      const result = await getBookmarkedIdsService("u1");

      expect(result).toEqual(["q1", "q2"]);
    });
  });
});
