import {
  addBookmarkService,
  removeBookmarkService,
  getBookmarkedQuestionsService,
  getBookmarkedIdsService,
} from "../services/bookmarkService.js";

export const addBookmark = async (req, res) => {
  const { id } = req.params;
  const data = await addBookmarkService(id, req.user.id);

  res.status(201).json({
    success: true,
    message: "Question bookmarked successfully",
    data,
  });
};

export const removeBookmark = async (req, res) => {
  const { id } = req.params;
  const data = await removeBookmarkService(id, req.user.id);

  res.status(200).json({
    success: true,
    message: "Bookmark removed successfully",
    data,
  });
};

export const getBookmarkedQuestions = async (req, res) => {
  const questions = await getBookmarkedQuestionsService(req.user.id);

  res.status(200).json({
    success: true,
    message: "Bookmarked questions fetched successfully",
    data: questions,
  });
};

export const getBookmarkedIds = async (req, res) => {
  const ids = await getBookmarkedIdsService(req.user.id);

  res.status(200).json({
    success: true,
    message: "Bookmarked question ids fetched successfully",
    data: ids,
  });
};
