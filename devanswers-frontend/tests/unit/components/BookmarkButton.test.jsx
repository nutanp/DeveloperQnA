import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import BookmarkButton from '../../../src/components/Shared/BookmarkButton';
import bookmarkReducer from '../../../src/reducers/bookmarkSlice';

const createStore = ({ userInfo = { userId: 'user-1', token: 'tok' }, savedIds = [] } = {}) =>
  configureStore({
    reducer: {
      user: () => ({ userInfo, loading: false, error: null }),
      bookmark: bookmarkReducer,
    },
    preloadedState: {
      bookmark: { savedIds, savedQuestions: [], loading: false, error: null },
    },
  });

const renderButton = (storeOptions = {}) => {
  const store = createStore(storeOptions);
  const utils = render(
    <Provider store={store}>
      <BookmarkButton questionId="question-1" />
    </Provider>,
  );
  return { store, ...utils };
};

describe('BookmarkButton', () => {
  it('shows the unsaved state when the question is not bookmarked', () => {
    renderButton({ savedIds: [] });
    expect(screen.getByLabelText('Save question')).toBeInTheDocument();
  });

  it('shows the saved state when the question is bookmarked', () => {
    renderButton({ savedIds: ['question-1'] });
    expect(screen.getByLabelText('Remove bookmark')).toBeInTheDocument();
  });

  it('blocks anonymous users with an alert and does not change state', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    const { store } = renderButton({ userInfo: null, savedIds: [] });

    await userEvent.click(screen.getByRole('button'));

    expect(window.alert).toHaveBeenCalledWith(expect.stringMatching(/logged in/i));
    expect(store.getState().bookmark.savedIds).toEqual([]);
  });

  it('optimistically flips to saved when an authenticated user clicks', async () => {
    renderButton({ savedIds: [] });

    await userEvent.click(screen.getByRole('button'));

    // optimistic update flips the icon immediately
    expect(await screen.findByLabelText('Remove bookmark')).toBeInTheDocument();
  });
});
