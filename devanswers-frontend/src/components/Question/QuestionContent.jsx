import { useState } from 'react';
import { Card, Row, Col, Badge, Form, Button } from 'react-bootstrap';
import { useDispatch, useSelector } from 'react-redux';
import { FaUser, FaClock, FaPencilAlt } from 'react-icons/fa';
import { voteQuestion, updateQuestion } from '../../reducers/questionSlice';
import { formatDate } from '../../utils/timeFormat';
import VoteButtons from '../Shared/VoteButtons';
import BookmarkButton from '../Shared/BookmarkButton';
import './QuestionContent.css';

const QuestionContent = ({ question }) => {
  const dispatch = useDispatch();
  const { userInfo } = useSelector((state) => state.user);

  const isAuthor =
    !!userInfo && question.author?._id === userInfo.userId;

  const tagsToString = (tags) =>
    (tags || []).map((t) => t.name || t).join(', ');

  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({
    title: question.title,
    description: question.description,
    tags: tagsToString(question.tags),
  });

  const startEditing = () => {
    setForm({
      title: question.title,
      description: question.description,
      tags: tagsToString(question.tags),
    });
    setIsEditing(true);
  };

  const isValid = form.title.trim() && form.description.trim();

  const handleSave = async () => {
    if (!isValid) return;
    try {
      await dispatch(
        updateQuestion({
          id: question._id,
          title: form.title,
          description: form.description,
          tags: form.tags,
        }),
      ).unwrap();
      setIsEditing(false);
    } catch {
      // error is surfaced via the slice; keep the form open so the user can retry
    }
  };

  return (
    <>
      {/* Question Header */}
      <Card className="mb-4 qcontent-header-card">
        <Card.Body className="p-3 p-sm-4">
          <div className="d-flex justify-content-between align-items-start gap-2">
            {isEditing ? (
              <Form.Control
                className="mb-2 qcontent-edit-title"
                aria-label="Question title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            ) : (
              <Card.Title as="h2" className="mb-3 qcontent-title">
                {question.title}
              </Card.Title>
            )}
            {isAuthor && !isEditing && (
              <Button
                variant="link"
                className="p-0 qcontent-edit-btn"
                aria-label="Edit question"
                title="Edit question"
                onClick={startEditing}
              >
                <FaPencilAlt />
              </Button>
            )}
          </div>
          <div className="d-flex flex-wrap align-items-center gap-3 gap-sm-4 qcontent-meta">
            <span className="d-flex align-items-center gap-2">
              <FaClock />
              Asked {formatDate(question.createdAt)}
            </span>
            {question.isEdited && (
              <span className="qcontent-edited-badge text-muted fst-italic">
                (edited)
              </span>
            )}
          </div>
        </Card.Body>
      </Card>

      {/* Question Content */}
      <Card className="mb-4 qcontent-body-card">
        <Card.Body className="p-3 p-sm-4">
          <Row>
            {/* Voting Controls */}
            <Col xs="auto" className="d-flex flex-column align-items-center pe-3 pe-sm-4">
              <VoteButtons
                voteCount={question.voteCount}
                authorId={question.author?._id}
                onVote={(voteType) => dispatch(voteQuestion({ question, voteType }))}
                variant="outline-secondary"
                upClassName="mb-2 qcontent-vote-btn"
                downClassName="mt-2 qcontent-vote-btn"
                countClassName="qcontent-vote-count"
                upIconClassName="qcontent-icon-up"
                downIconClassName="qcontent-icon-down"
                itemType="question"
              />
              <BookmarkButton
                questionId={question._id}
                variant="outline-secondary"
                className="mt-3 qcontent-bookmark-btn"
              />
            </Col>

            {/* Main Content */}
            <Col>
              {isEditing ? (
                <>
                  <Form.Control
                    as="textarea"
                    rows={5}
                    className="mb-3 qcontent-edit-description"
                    aria-label="Question description"
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                  />
                  <Form.Control
                    className="mb-3 qcontent-edit-tags"
                    aria-label="Question tags"
                    placeholder="Comma-separated tags"
                    value={form.tags}
                    onChange={(e) => setForm({ ...form, tags: e.target.value })}
                  />
                  <div className="d-flex gap-2 mb-2">
                    <Button
                      variant="primary"
                      onClick={handleSave}
                      disabled={!isValid}
                    >
                      Save
                    </Button>
                    <Button
                      variant="outline-secondary"
                      onClick={() => setIsEditing(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="mb-4 qcontent-description">
                    {question.description}
                  </div>

                  <div className="mb-4">
                    {question.tags?.map((tag, idx) => (
                      <Badge
                        key={tag._id || tag.name || idx}
                        className="me-2 mb-2 qcontent-tag-badge"
                      >
                        {tag.name || tag}
                      </Badge>
                    ))}
                  </div>
                </>
              )}

              <div className="d-flex align-items-center gap-2 qcontent-author-row">
                <FaUser className="qcontent-icon-sm" />
                <span>Posted by </span>
                <strong className="qcontent-author-name">{question.author?.name}</strong>
              </div>
            </Col>
          </Row>
        </Card.Body>
      </Card>
    </>
  );
};

export default QuestionContent;
