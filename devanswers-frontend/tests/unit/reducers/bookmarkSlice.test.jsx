// Unit tests for bookmarkSlice.js using the direct reducer + action creator pattern.
import { describe, it, expect } from 'vitest';
import bookmarkReducer, {
  fetchBookmarkIds,
  fetchSavedQuestions,
  toggleBookmark,
  selectIsBookmarked,
} from '../../../src/reducers/bookmarkSlice.js';

const initialState = {
  savedIds: [],
  savedQuestions: [],
  loading: false,
  error: null,
};

describe('bookmarkSlice', () => {
  it('returns the initial state', () => {
    expect(bookmarkReducer(undefined, { type: 'unknown' })).toEqual(initialState);
  });

  describe('fetchBookmarkIds', () => {
    it('populates savedIds on fulfilled', () => {
      const state = bookmarkReducer(
        initialState,
        fetchBookmarkIds.fulfilled(['q1', 'q2'], ''),
      );
      expect(state.savedIds).toEqual(['q1', 'q2']);
    });
  });

  describe('fetchSavedQuestions', () => {
    it('populates savedQuestions and syncs savedIds on fulfilled', () => {
      const questions = [{ _id: 'q1' }, { _id: 'q2' }];
      const state = bookmarkReducer(
        initialState,
        fetchSavedQuestions.fulfilled(questions, ''),
      );
      expect(state.savedQuestions).toEqual(questions);
      expect(state.savedIds).toEqual(['q1', 'q2']);
      expect(state.loading).toBe(false);
    });
  });

  describe('toggleBookmark (optimistic)', () => {
    it('optimistically adds an id on pending when not saved', () => {
      const state = bookmarkReducer(
        initialState,
        toggleBookmark.pending('rid', { questionId: 'q1', isBookmarked: false }),
      );
      expect(state.savedIds).toContain('q1');
    });

    it('optimistically removes an id on pending when already saved', () => {
      const state = bookmarkReducer(
        { ...initialState, savedIds: ['q1'] },
        toggleBookmark.pending('rid', { questionId: 'q1', isBookmarked: true }),
      );
      expect(state.savedIds).not.toContain('q1');
    });

    it('reverts the optimistic add on rejection', () => {
      // pending optimistically added q1 (isBookmarked: false); rejection must remove it
      const optimistic = { ...initialState, savedIds: ['q1'] };
      const state = bookmarkReducer(
        optimistic,
        toggleBookmark.rejected(null, 'rid', { questionId: 'q1', isBookmarked: false }, 'failed'),
      );
      expect(state.savedIds).not.toContain('q1');
      expect(state.error).toBe('failed');
    });

    it('reverts the optimistic remove on rejection', () => {
      // pending optimistically removed q1 (isBookmarked: true); rejection must add it back
      const state = bookmarkReducer(
        { ...initialState, savedIds: [] },
        toggleBookmark.rejected(null, 'rid', { questionId: 'q1', isBookmarked: true }, 'failed'),
      );
      expect(state.savedIds).toContain('q1');
    });

    it('removes a question from savedQuestions when unsaved (fulfilled bookmarked:false)', () => {
      const state = bookmarkReducer(
        { ...initialState, savedQuestions: [{ _id: 'q1' }, { _id: 'q2' }] },
        toggleBookmark.fulfilled({ questionId: 'q1', bookmarked: false }, 'rid', {
          questionId: 'q1',
          isBookmarked: true,
        }),
      );
      expect(state.savedQuestions.map((q) => q._id)).toEqual(['q2']);
    });
  });

  describe('logout reset', () => {
    it('clears saved state on user/logout', () => {
      const populated = {
        savedIds: ['q1'],
        savedQuestions: [{ _id: 'q1' }],
        loading: false,
        error: null,
      };
      expect(bookmarkReducer(populated, { type: 'user/logout' })).toEqual(initialState);
    });
  });

  describe('selectIsBookmarked', () => {
    it('returns true only for saved ids', () => {
      const state = { bookmark: { savedIds: ['q1'] } };
      expect(selectIsBookmarked('q1')(state)).toBe(true);
      expect(selectIsBookmarked('q2')(state)).toBe(false);
    });
  });
});
