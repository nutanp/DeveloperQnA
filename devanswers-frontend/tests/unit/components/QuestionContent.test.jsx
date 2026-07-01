import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import QuestionContent from '../../../src/components/Question/QuestionContent';
import questionReducer from '../../../src/reducers/questionSlice';

const createMockStore = (userId = 'user-1') => {
  return configureStore({
    reducer: {
      question: questionReducer,
      user: () => ({
        userInfo: { userId, token: 'tok' },
        loading: false,
        error: null,
      }),
    },
  });
};

const mockQuestion = {
  _id: 'q1',
  title: 'How do I use the useEffect hook?',
  description: 'I have trouble with the dependency array.',
  voteCount: 8,
  tags: [
    { _id: 't1', name: 'react' },
    { _id: 't2', name: 'hooks' },
  ],
  author: { _id: 'user-2', name: 'Alice' },
  createdAt: '2026-01-15T00:00:00.000Z',
};

const renderQuestionContent = (question = mockQuestion, userId = 'user-1') => {
  const store = createMockStore(userId);
  return render(
    <Provider store={store}>
      <QuestionContent question={question} />
    </Provider>
  );
};

// A question authored by the logged-in user (user-1).
const ownedQuestion = { ...mockQuestion, author: { _id: 'user-1', name: 'Me' } };

describe('QuestionContent Component', () => {
  it('renders the question title', () => {
    renderQuestionContent();
    expect(screen.getByText('How do I use the useEffect hook?')).toBeInTheDocument();
  });

  it('renders the question description', () => {
    renderQuestionContent();
    expect(screen.getByText('I have trouble with the dependency array.')).toBeInTheDocument();
  });

  it('renders the vote count', () => {
    renderQuestionContent();
    expect(screen.getByText('8')).toBeInTheDocument();
  });

  it('renders tags as badges', () => {
    renderQuestionContent();
    expect(screen.getByText('react')).toBeInTheDocument();
    expect(screen.getByText('hooks')).toBeInTheDocument();
  });

  it('renders the author name', () => {
    renderQuestionContent();
    expect(screen.getByText('Alice')).toBeInTheDocument();
  });

  it('renders upvote and downvote buttons', () => {
    renderQuestionContent();
    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(2);
  });

  it('renders the "Asked" date text', () => {
    renderQuestionContent();
    expect(screen.getByText(/Asked/i)).toBeInTheDocument();
  });

  it('renders "Posted by" label for the author', () => {
    renderQuestionContent();
    expect(screen.getByText(/Posted by/i)).toBeInTheDocument();
  });

  describe('editing', () => {
    it('does not show an edit affordance to a non-author', () => {
      renderQuestionContent(mockQuestion); // author is user-2
      expect(screen.queryByLabelText('Edit question')).not.toBeInTheDocument();
    });

    it('shows an edit pencil to the author', () => {
      renderQuestionContent(ownedQuestion);
      expect(screen.getByLabelText('Edit question')).toBeInTheDocument();
    });

    it('opens a pre-filled edit form when the pencil is clicked', async () => {
      renderQuestionContent(ownedQuestion);
      await userEvent.click(screen.getByLabelText('Edit question'));

      expect(screen.getByLabelText('Question title')).toHaveValue(ownedQuestion.title);
      expect(screen.getByLabelText('Question description')).toHaveValue(
        ownedQuestion.description,
      );
      expect(screen.getByLabelText('Question tags')).toHaveValue('react, hooks');
    });

    it('disables Save when the title is cleared', async () => {
      renderQuestionContent(ownedQuestion);
      await userEvent.click(screen.getByLabelText('Edit question'));
      await userEvent.clear(screen.getByLabelText('Question title'));

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    });

    it('cancels editing without changing the displayed content', async () => {
      renderQuestionContent(ownedQuestion);
      await userEvent.click(screen.getByLabelText('Edit question'));
      await userEvent.click(screen.getByRole('button', { name: /cancel/i }));

      expect(screen.queryByLabelText('Question title')).not.toBeInTheDocument();
      expect(screen.getByText(ownedQuestion.title)).toBeInTheDocument();
    });

    it('exits edit mode after a successful save', async () => {
      renderQuestionContent(ownedQuestion);
      await userEvent.click(screen.getByLabelText('Edit question'));

      const title = screen.getByLabelText('Question title');
      await userEvent.clear(title);
      await userEvent.type(title, 'A better title');
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));

      await waitFor(() =>
        expect(screen.queryByLabelText('Question title')).not.toBeInTheDocument(),
      );
    });

    it('shows an "edited" indicator only when the post was edited', () => {
      const { unmount } = renderQuestionContent(ownedQuestion);
      expect(screen.queryByText(/edited/i)).not.toBeInTheDocument();
      unmount();

      renderQuestionContent({ ...ownedQuestion, isEdited: true });
      expect(screen.getByText(/edited/i)).toBeInTheDocument();
    });
  });
});
