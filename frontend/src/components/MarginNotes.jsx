import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../context/useAuth';
import { createAnnotationRequest, deleteAnnotationRequest } from '../api/annotationApi';
import './MarginNotes.css';

// Splits content into paragraphs the same way BlogDetailPage renders them,
// and tracks the running character offset of each paragraph within the
// flattened text. This lets us map a DOM selection back to a stable
// (startOffset, endOffset) pair against plain text, independent of markup.
const buildParagraphs = (content) => {
  const paragraphs = [];
  let cursor = 0;
  content.split('\n').forEach((raw) => {
    const text = raw;
    if (text.trim()) {
      paragraphs.push({ text, start: cursor });
    }
    // +1 for the newline character that split() consumed
    cursor += raw.length + 1;
  });
  return paragraphs;
};

const MarginNotes = ({ blog, annotations, onCreate, onDelete }) => {
  const { isAuthenticated, user } = useAuth();
  const bodyRef = useRef(null);

  const [selection, setSelection] = useState(null); // { quote, startOffset, endOffset, y }
  const [composerOpen, setComposerOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [activeNoteId, setActiveNoteId] = useState(null);
  const [tappedNoteId, setTappedNoteId] = useState(null);

  const paragraphs = buildParagraphs(blog.content);
  const [railTops, setRailTops] = useState({});

  // After each render, find where each highlighted phrase actually sits
  // (its <mark> element's offsetTop within the body), then stack the
  // margin notes in that same order — nudging any that would overlap
  // their neighbor down just enough to clear it. This keeps notes close
  // to their highlight without piling on top of each other.
  useEffect(() => {
    if (!bodyRef.current) return;
    const marks = bodyRef.current.querySelectorAll('[data-annotation-id]');
    const desired = [];
    marks.forEach((mark) => {
      desired.push({ id: mark.dataset.annotationId, top: mark.offsetTop });
    });
    desired.sort((a, b) => a.top - b.top);

    const MIN_GAP = 92; // approximate min height of a note card + breathing room
    let lastBottom = -Infinity;
    const next = {};
    desired.forEach(({ id, top }) => {
      const placedTop = Math.max(top, lastBottom + MIN_GAP);
      next[id] = placedTop;
      lastBottom = placedTop;
    });
    setRailTops(next);
  }, [annotations, blog.content]);

  const closeComposer = useCallback(() => {
    setSelection(null);
    setComposerOpen(false);
    setNoteText('');
    setError('');
  }, []);

  // Detect a text selection inside the post body and figure out its
  // plain-text offset so it can be saved and re-anchored later.
  const handleMouseUp = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;

    const rawText = sel.toString();
    const text = rawText.trim();
    if (!text || text.length > 280) return;

    const range = sel.getRangeAt(0);
    if (!bodyRef.current || !bodyRef.current.contains(range.commonAncestorContainer)) return;

    // Find which paragraph <p> the selection starts in, by walking up
    // from the anchor node to find its data-offset paragraph wrapper.
    let node = range.startContainer;
    while (node && node !== bodyRef.current && !node.dataset?.pOffset) {
      node = node.parentNode;
    }
    if (!node || node === bodyRef.current) return;

    const paragraphStart = parseInt(node.dataset.pOffset, 10);

    // Measure the raw (untrimmed) selection's offset within the paragraph
    // using the Range API itself, rather than searching for the quoted
    // text — so a phrase that repeats within the same paragraph still
    // anchors to the exact occurrence the reader selected. Then shift
    // past any leading whitespace that .trim() removed, so the stored
    // offsets line up exactly with `text`.
    const preRange = document.createRange();
    preRange.selectNodeContents(node);
    preRange.setEnd(range.startContainer, range.startOffset);
    const rawLocalStart = preRange.toString().length;
    const leadingWhitespace = rawText.length - rawText.trimStart().length;

    const startOffset = paragraphStart + rawLocalStart + leadingWhitespace;
    const endOffset = startOffset + text.length;

    const rect = range.getBoundingClientRect();
    const bodyRect = bodyRef.current.getBoundingClientRect();

    setSelection({
      quote: text,
      startOffset,
      endOffset,
      y: rect.top - bodyRect.top + bodyRef.current.scrollTop,
    });
    setComposerOpen(false);
  }, []);

  useEffect(() => {
    document.addEventListener('mouseup', handleMouseUp);
    return () => document.removeEventListener('mouseup', handleMouseUp);
  }, [handleMouseUp]);

  const handleSubmitNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSubmitting(true);
    setError('');
    try {
      const { data } = await createAnnotationRequest(blog._id, {
        quote: selection.quote,
        startOffset: selection.startOffset,
        endOffset: selection.endOffset,
        note: noteText.trim(),
      });
      onCreate(data.annotation);
      window.getSelection()?.removeAllRanges();
      closeComposer();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save that note.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteNote = async (id) => {
    try {
      await deleteAnnotationRequest(id);
      onDelete(id);
    } catch {
      // Silently ignore — note simply stays visible if removal fails
    }
  };

  // Render a paragraph's text with any annotated phrases wrapped in a
  // <mark>, so the highlight appears directly in the body copy. Returns
  // the rendered nodes plus the list of annotations found in this
  // paragraph, so the caller can show a tapped note inline on mobile.
  const renderParagraph = (paragraph) => {
    const { text, start } = paragraph;
    const end = start + text.length;

    const hits = annotations
      .filter((a) => a.startOffset >= start && a.endOffset <= end)
      .sort((a, b) => a.startOffset - b.startOffset);

    if (hits.length === 0) {
      return { nodes: text, hits };
    }

    const nodes = [];
    let cursor = 0;
    hits.forEach((hit, i) => {
      const localStart = hit.startOffset - start;
      const localEnd = hit.endOffset - start;
      if (localStart > cursor) {
        nodes.push(text.slice(cursor, localStart));
      }
      nodes.push(
        <mark
          key={hit._id}
          data-annotation-id={hit._id}
          className={`margin-mark${activeNoteId === hit._id ? ' is-active' : ''}`}
          onMouseEnter={() => setActiveNoteId(hit._id)}
          onMouseLeave={() => setActiveNoteId(null)}
          onClick={() => setTappedNoteId((current) => (current === hit._id ? null : hit._id))}
        >
          {text.slice(localStart, localEnd)}
        </mark>
      );
      cursor = localEnd;
      if (i === hits.length - 1 && cursor < text.length) {
        nodes.push(text.slice(cursor));
      }
    });
    return { nodes, hits };
  };

  return (
    <div className="margin-layout">
      <div className="margin-body" ref={bodyRef}>
        {paragraphs.map((p) => {
          const { nodes, hits } = renderParagraph(p);
          const tappedHit = hits.find((h) => h._id === tappedNoteId);
          return (
            <div key={p.start}>
              <p data-p-offset={p.start}>{nodes}</p>
              {tappedHit && (
                <div className="margin-mobile-note">
                  <p className="margin-note-text">{tappedHit.note}</p>
                  <p className="margin-note-meta">{tappedHit.author?.name || 'A reader'}</p>
                </div>
              )}
            </div>
          );
        })}

        {selection && !composerOpen && (
          <button
            className="margin-add-btn"
            style={{ top: selection.y }}
            onClick={() => {
              if (!isAuthenticated) {
                setError('Sign in to leave a note in the margin.');
                return;
              }
              setComposerOpen(true);
            }}
          >
            + Note
          </button>
        )}

        {selection && composerOpen && (
          <form className="margin-composer" style={{ top: selection.y }} onSubmit={handleSubmitNote}>
            <p className="margin-composer-quote">&ldquo;{selection.quote}&rdquo;</p>
            <textarea
              autoFocus
              placeholder="Write a note in the margin…"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              maxLength={500}
            />
            {error && <p className="margin-composer-error">{error}</p>}
            <div className="margin-composer-actions">
              <button type="button" className="btn btn-text btn-sm" onClick={closeComposer}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={submitting || !noteText.trim()}>
                {submitting ? 'Pinning…' : 'Pin note'}
              </button>
            </div>
          </form>
        )}

        {error && !composerOpen && <p className="margin-inline-error">{error}</p>}
      </div>

      <aside className="margin-rail" aria-label="Margin notes">
        {annotations.map((a) => (
          <div
            key={a._id}
            className={`margin-note${activeNoteId === a._id ? ' is-active' : ''}`}
            style={{ top: railTops[a._id] ?? 0 }}
            onMouseEnter={() => setActiveNoteId(a._id)}
            onMouseLeave={() => setActiveNoteId(null)}
          >
            <p className="margin-note-text">{a.note}</p>
            <p className="margin-note-meta">
              {a.author?.name || 'A reader'}
              {user && a.author?._id === user.id && (
                <button className="margin-note-remove" onClick={() => handleDeleteNote(a._id)} title="Remove note">
                  ×
                </button>
              )}
            </p>
          </div>
        ))}
      </aside>
    </div>
  );
};

export default MarginNotes;
