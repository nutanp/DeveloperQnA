import { Button } from 'react-bootstrap';
import { FaBookmark, FaRegBookmark } from 'react-icons/fa';
import { useDispatch, useSelector } from 'react-redux';
import { toggleBookmark, selectIsBookmarked } from '../../reducers/bookmarkSlice';

/**
 * Shared bookmark toggle used by QuestionCard, QuestionContent and the profile list.
 * Handles the auth guard internally (like VoteButtons) and reflects saved state
 * from the bookmark slice's savedIds.
 */
const BookmarkButton = ({
  questionId,
  variant = 'link',
  className = '',
  iconClassName = '',
}) => {
  const dispatch = useDispatch();
  const { userInfo } = useSelector((state) => state.user);
  const isAuthenticated = !!userInfo;
  const isBookmarked = useSelector(selectIsBookmarked(questionId));

  const handleClick = (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      alert('You must be logged in to bookmark a question.');
      return;
    }

    dispatch(toggleBookmark({ questionId, isBookmarked }));
  };

  return (
    <Button
      variant={variant}
      onClick={handleClick}
      className={className}
      aria-label={isBookmarked ? 'Remove bookmark' : 'Save question'}
      aria-pressed={isBookmarked}
      title={isBookmarked ? 'Remove bookmark' : 'Save question'}
    >
      {isBookmarked ? (
        <FaBookmark className={iconClassName} />
      ) : (
        <FaRegBookmark className={iconClassName} />
      )}
    </Button>
  );
};

export default BookmarkButton;
