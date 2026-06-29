import axiosInstance from "../api/axiosInstance.js";
import { BOOKMARK_API } from "../config/config.js";

export const addBookmark = async (questionId, token) => {
  const res = await axiosInstance.post(
    BOOKMARK_API.ADD(questionId),
    {},
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return res.data.data;
};

export const removeBookmark = async (questionId, token) => {
  const res = await axiosInstance.delete(BOOKMARK_API.REMOVE(questionId), {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data.data;
};

export const getBookmarkedQuestions = async (token) => {
  const res = await axiosInstance.get(BOOKMARK_API.GET_ALL, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data.data || [];
};

export const getBookmarkedIds = async (token) => {
  const res = await axiosInstance.get(BOOKMARK_API.GET_IDS, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.data.data || [];
};
