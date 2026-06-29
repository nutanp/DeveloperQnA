import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import {
  addBookmark,
  removeBookmark,
  getBookmarkedQuestions,
  getBookmarkedIds,
} from "../services/bookmarkService.js";

const initialState = {
  savedIds: [],
  savedQuestions: [],
  loading: false,
  error: null,
};

// Fetch the ids of all questions the logged-in user has saved.
// Dispatched on authenticated app load so bookmark icons render correctly.
export const fetchBookmarkIds = createAsyncThunk(
  "bookmark/fetchBookmarkIds",
  async (_, { getState, rejectWithValue }) => {
    try {
      const { token } = getState().user.userInfo || {};
      return await getBookmarkedIds(token);
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
          error.message ||
          "Failed to fetch bookmarks",
      );
    }
  },
);

// Fetch the full saved questions (feed shape) for the profile page.
export const fetchSavedQuestions = createAsyncThunk(
  "bookmark/fetchSavedQuestions",
  async (_, { getState, rejectWithValue }) => {
    try {
      const { token } = getState().user.userInfo || {};
      return await getBookmarkedQuestions(token);
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
          error.message ||
          "Failed to fetch saved questions",
      );
    }
  },
);

// Toggle a bookmark. The caller passes the CURRENT saved state (isBookmarked) so the
// request direction is deterministic — we must not re-read savedIds here, because the
// `pending` reducer below runs first and has already optimistically flipped it.
export const toggleBookmark = createAsyncThunk(
  "bookmark/toggleBookmark",
  async ({ questionId, isBookmarked }, { getState, rejectWithValue }) => {
    try {
      const { token } = getState().user.userInfo || {};
      if (isBookmarked) {
        await removeBookmark(questionId, token);
      } else {
        await addBookmark(questionId, token);
      }
      return { questionId, bookmarked: !isBookmarked };
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || error.message || "Failed to update bookmark",
      );
    }
  },
);

const bookmarkSlice = createSlice({
  name: "bookmark",
  initialState,
  extraReducers: (builder) => {
    builder
      // fetch ids
      .addCase(fetchBookmarkIds.fulfilled, (state, action) => {
        state.savedIds = action.payload;
      })
      .addCase(fetchBookmarkIds.rejected, (state, action) => {
        state.error = action.payload || action.error.message;
      })

      // fetch saved questions (profile)
      .addCase(fetchSavedQuestions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchSavedQuestions.fulfilled, (state, action) => {
        state.loading = false;
        state.savedQuestions = action.payload;
        // keep ids in sync with the freshly loaded list
        state.savedIds = action.payload.map((q) => q._id);
      })
      .addCase(fetchSavedQuestions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload || action.error.message;
      })

      // toggle (optimistic) — direction comes from the arg, applied idempotently
      .addCase(toggleBookmark.pending, (state, action) => {
        state.error = null;
        const { questionId, isBookmarked } = action.meta.arg;
        if (isBookmarked) {
          // was saved -> optimistically remove
          state.savedIds = state.savedIds.filter((id) => id !== questionId);
        } else if (!state.savedIds.includes(questionId)) {
          // was not saved -> optimistically add
          state.savedIds.push(questionId);
        }
      })
      .addCase(toggleBookmark.fulfilled, (state, action) => {
        const { questionId, bookmarked } = action.payload;
        // If a question was unsaved, drop it from the profile list immediately.
        if (!bookmarked) {
          state.savedQuestions = state.savedQuestions.filter(
            (q) => q._id !== questionId,
          );
        }
      })
      .addCase(toggleBookmark.rejected, (state, action) => {
        // Revert the optimistic change (undo what `pending` did).
        const { questionId, isBookmarked } = action.meta.arg;
        if (isBookmarked) {
          // we optimistically removed it -> add it back
          if (!state.savedIds.includes(questionId)) {
            state.savedIds.push(questionId);
          }
        } else {
          // we optimistically added it -> remove it
          state.savedIds = state.savedIds.filter((id) => id !== questionId);
        }
        state.error = action.payload || action.error.message;
      })

      // Reset saved state on logout so it never leaks to the next user.
      .addCase("user/logout", () => initialState);
  },
});

export const selectIsBookmarked = (questionId) => (state) =>
  (state.bookmark?.savedIds || []).includes(questionId);

export default bookmarkSlice.reducer;
