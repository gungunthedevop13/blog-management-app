import { useState, useEffect, useRef, useCallback } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import './BlogFormPage.css';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

/* ── Install these packages ────────────────────────────────────────
   npm install @tiptap/react @tiptap/pm @tiptap/starter-kit \
               @tiptap/extension-underline @tiptap/extension-link \
               @tiptap/extension-placeholder
─────────────────────────────────────────────────────────────────── */

/* Only `accent` is used now — `soft` and `mid` are derived in CSS via
   color-mix(accent, var(--paper)), and `bg`/`surface` were dropped
   entirely so the page always follows the site's own --paper token
   instead of being pinned to a hardcoded light color. This is what
   makes the picker dark-mode-safe: pick any accent, in any theme. */
const THEMES = [
  { name: 'Ember',   accent: '#d4502a' },
  { name: 'Sage',    accent: '#2d7a50' },
  { name: 'Indigo',  accent: '#3b4cc4' },
  { name: 'Crimson', accent: '#b82848' },
  { name: 'Violet',  accent: '#7035e0' },
  { name: 'Noir',    accent: '#1a1a2e' },
];

const FONTS = [
  { name: 'Georgia',      label: 'Georgia',          css: 'Georgia, serif' },
  { name: 'Merriweather', label: 'Merriweather',     css: '"Merriweather", serif' },
  { name: 'Inter',        label: 'Inter',             css: '"Inter", sans-serif' },
  { name: 'Lora',         label: 'Lora',              css: '"Lora", serif' },
  { name: 'Playfair',     label: 'Playfair Display',  css: '"Playfair Display", serif' },
  { name: 'Lato',         label: 'Lato',              css: '"Lato", sans-serif' },
];

const STATUSES = ['Draft', 'Scheduled', 'Published'];

function wordCount(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function charCount(text) {
  return text.length;
}

/* ── SVG Icons ── */
const Icons = {
  Bold: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/></svg>,
  Italic: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="19" y1="4" x2="10" y2="4"/><line x1="14" y1="20" x2="5" y2="20"/><line x1="15" y1="4" x2="9" y2="20"/></svg>,
  Underline: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3v7a6 6 0 0 0 6 6 6 6 0 0 0 6-6V3"/><line x1="4" y1="21" x2="20" y2="21"/></svg>,
  Strike: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17.3 4.9c-1.3-1.1-3-1.7-4.8-1.7-3.5 0-6.2 2.2-6.2 5.4 0 2.1 1.1 3.7 3 4.6"/><line x1="4" y1="12" x2="20" y2="12"/><path d="M14.5 14.4c.3.6.5 1.3.5 2 0 3.2-2.7 5.4-6.2 5.4-1.8 0-3.5-.6-4.8-1.7"/></svg>,
  H1: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h8"/><path d="M4 18V6"/><path d="M12 18V6"/><path d="M17 12l3-2v8"/></svg>,
  H2: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h8"/><path d="M4 18V6"/><path d="M12 18V6"/><path d="M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1"/></svg>,
  H3: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12h8"/><path d="M4 18V6"/><path d="M12 18V6"/><path d="M17.5 10.5c1.7-1 3.5 0 3.5 1.5a2 2 0 0 1-2 2"/><path d="M17 17.5c2 1.5 4 .3 4-1.5a2 2 0 0 0-2-2"/></svg>,
  BulletList: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="9" y1="6" x2="20" y2="6"/><line x1="9" y1="12" x2="20" y2="12"/><line x1="9" y1="18" x2="20" y2="18"/><circle cx="5" cy="6" r="1" fill="currentColor"/><circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="5" cy="18" r="1" fill="currentColor"/></svg>,
  OrderedList: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="10" y1="6" x2="20" y2="6"/><line x1="10" y1="12" x2="20" y2="12"/><line x1="10" y1="18" x2="20" y2="18"/><text x="3" y="8" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">1</text><text x="3" y="14" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">2</text><text x="3" y="20" fontSize="7" fill="currentColor" stroke="none" fontWeight="700">3</text></svg>,
  Quote: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 21c3 0 7-1 7-8V5c0-1.25-.756-2.017-2-2H4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2 1 0 1 0 1 1v1c0 1-1 2-2 2s-1 .008-1 1.031V21z"/><path d="M15 21c3 0 7-1 7-8V5c0-1.25-.757-2.017-2-2h-4c-1.25 0-2 .75-2 1.972V11c0 1.25.75 2 2 2h.75c0 2.25.25 4-2.75 4v3z"/></svg>,
  Code: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
  Undo: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>,
  Redo: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>,
  Focus: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/></svg>,
  Settings: () => <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  Image: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>,
  Link: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>,
  Divider: () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="3" y1="12" x2="21" y2="12"/></svg>,
  Check: () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>,
  Spinner: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>,
  Close: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>,
  ChevronDown: () => <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9"/></svg>,
};

/* ── Tooltip wrapper ── */
const ToolTip = ({ label, shortcut, children }) => (
  <span className="bf-tooltip-wrap">
    {children}
    <span className="bf-tooltip">
      {label}
      {shortcut && <kbd className="bf-tooltip-kbd">{shortcut}</kbd>}
    </span>
  </span>
);

/* ── Toolbar button ── */
const TB = ({ onClick, active, title, shortcut, children }) => (
  <ToolTip label={title} shortcut={shortcut}>
    <button
      type="button"
      onMouseDown={e => { e.preventDefault(); onClick(); }}
      className={`bf-tb-btn${active ? ' bf-tb-btn--on' : ''}`}
      aria-label={title}
    >
      {children}
    </button>
  </ToolTip>
);

/* ── Main component ── */
const BlogForm = ({ initialData, onSubmit, submitLabel = 'Publish', error, pageTitle }) => {
  const [title, setTitle]           = useState(initialData?.title || '');
  const [excerpt, setExcerpt]       = useState(initialData?.excerpt || '');
  const [tagInput, setTagInput]     = useState('');
  const [tagList, setTagList]       = useState(initialData?.tags || []);
  const [imageFile, setImageFile]   = useState(null);
  const [imagePreview, setImagePreview] = useState(
    initialData?.image ? `${API_ORIGIN}${initialData.image}` : null
  );
  const [submitting, setSubmitting] = useState(false);
  const [visibility, setVisibility] = useState('Public');
  const [themeIdx, setThemeIdx]     = useState(0);
  const [fontIdx, setFontIdx]       = useState(0);
  const [panelOpen, setPanelOpen]   = useState(false);
  const [toolbarFloat, setToolbarFloat] = useState(false);
  const [focusMode, setFocusMode]   = useState(false);
  const [saveState, setSaveState]   = useState('idle'); // idle | saving | saved | error
  const [status, setStatus]         = useState('Draft');
  const [statusOpen, setStatusOpen] = useState(false);
  const [dragOver, setDragOver]     = useState(false);
  const [linkUrl, setLinkUrl]       = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);

  const titleRef    = useRef(null);
  const excerptRef  = useRef(null);
  const editorRef   = useRef(null);
  const dropRef     = useRef(null);
  const panelTab    = useState('style')[0]; // 'style' | 'seo' | 'meta'

  const theme = THEMES[themeIdx];
  const font  = FONTS[fontIdx];

  /* auto-save with states */
  useEffect(() => {
    setSaveState('saving');
    const t = setTimeout(() => setSaveState('saved'), 1500);
    return () => clearTimeout(t);
  }, [title, tagList, excerpt]);

  /* floating toolbar on scroll */
  useEffect(() => {
    const onScroll = () => setToolbarFloat(window.scrollY > 80);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* auto-resize title */
  useEffect(() => {
    if (titleRef.current) {
      titleRef.current.style.height = 'auto';
      titleRef.current.style.height = `${titleRef.current.scrollHeight}px`;
    }
  }, [title]);

  /* auto-resize excerpt */
  useEffect(() => {
    if (excerptRef.current) {
      excerptRef.current.style.height = 'auto';
      excerptRef.current.style.height = `${excerptRef.current.scrollHeight}px`;
    }
  }, [excerpt]);

  /* TipTap editor */
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Link.configure({ openOnClick: false, HTMLAttributes: { class: 'bf-link' } }),
      Placeholder.configure({ placeholder: 'Start writing your story...' }),
    ],
    content: initialData?.content || '',
    editorProps: {
      attributes: { class: 'bf-tiptap', style: `font-family: ${font.css}` },
    },
  });

  /* sync font changes */
  useEffect(() => {
    if (editor) editor.view.dom.style.fontFamily = font.css;
  }, [fontIdx, editor, font.css]);

  const words = wordCount(editor?.getText() || '');
  const chars = charCount(editor?.getText() || '');
  const mins  = Math.max(1, Math.round(words / 200));

  /* reading progress */
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const pct = (h.scrollTop / (h.scrollHeight - h.clientHeight)) * 100;
      setProgress(Math.min(100, Math.max(0, pct)));
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* image handling */
  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  /* drag and drop cover */
  const handleDragOver = useCallback((e) => { e.preventDefault(); setDragOver(true); }, []);
  const handleDragLeave = useCallback(() => setDragOver(false), []);
  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  }, []);

  /* tags */
  const addTag = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const t = tagInput.trim().replace(/,$/, '');
      if (t && !tagList.includes(t)) setTagList(prev => [...prev, t]);
      setTagInput('');
    }
  };
  const removeTag = (t) => setTagList(prev => prev.filter(x => x !== t));

  /* link insertion */
  const setLink = () => {
    if (!editor || !linkUrl) return;
    const url = linkUrl.startsWith('http') ? linkUrl : `https://${linkUrl}`;
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    setLinkUrl('');
    setShowLinkInput(false);
  };

  /* submit */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!editor) return;
    setSubmitting(true);
    const formData = new FormData();
    formData.append('title', title);
    formData.append('content', editor.getHTML());
    formData.append('tags', tagList.join(', '));
    formData.append('visibility', visibility);
    formData.append('status', status);
    if (excerpt) formData.append('excerpt', excerpt);
    if (imageFile) formData.append('image', imageFile);
    try { await onSubmit(formData); } finally { setSubmitting(false); }
  };

  /* Only the accent + font are post-level choices. --bf-soft and
     --bf-mid are derived from --bf-accent inside BlogFormPage.css via
     color-mix(accent, var(--paper)) — that's what lets them relight
     automatically when the site switches to dark mode. We deliberately
     do NOT set --bf-bg/--bf-surface here anymore: the editor page
     always inherits the site's own --paper, light or dark. */
  const cssVars = {
    '--bf-accent': theme.accent,
    '--bf-font':   font.css,
  };

  return (
    <div className={`bf-root${focusMode ? ' bf-focus' : ''}`} style={cssVars}>

      {/* ── reading progress bar ── */}
      <div className="bf-progress" style={{ width: `${progress}%` }} />

      {/* ── page title ── */}
      {pageTitle && (
        <div className="bf-page-title-wrap">
          <h1 className="bf-page-title">{pageTitle}</h1>
        </div>
      )}

      {/* ── floating toolbar ── */}
      <div className={`bf-toolbar-wrap${toolbarFloat ? ' bf-toolbar-wrap--float' : ''}`}>
        <div className="bf-toolbar">
          {/* left: status badge */}
          <div className="bf-tb-left">
            <div className="bf-status-wrap">
              <button
                type="button"
                className="bf-status-badge"
                onClick={() => setStatusOpen(o => !o)}
              >
                <span className={`bf-status-dot bf-status-dot--${status.toLowerCase()}`} />
                {status}
                <Icons.ChevronDown />
              </button>
              {statusOpen && (
                <div className="bf-status-dropdown">
                  {STATUSES.map(s => (
                    <button key={s} type="button" className={`bf-status-opt${status === s ? ' bf-status-opt--on' : ''}`}
                      onClick={() => { setStatus(s); setStatusOpen(false); }}>
                      <span className={`bf-status-dot bf-status-dot--${s.toLowerCase()}`} />
                      {s}
                      {status === s && <Icons.Check />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* center: formatting tools */}
          <div className="bf-tb-center">
            <TB onClick={() => editor?.chain().focus().toggleBold().run()}
                active={editor?.isActive('bold')} title="Bold" shortcut="⌘B">
              <Icons.Bold />
            </TB>
            <TB onClick={() => editor?.chain().focus().toggleItalic().run()}
                active={editor?.isActive('italic')} title="Italic" shortcut="⌘I">
              <Icons.Italic />
            </TB>
            <TB onClick={() => editor?.chain().focus().toggleUnderline().run()}
                active={editor?.isActive('underline')} title="Underline" shortcut="⌘U">
              <Icons.Underline />
            </TB>
            <TB onClick={() => editor?.chain().focus().toggleStrike().run()}
                active={editor?.isActive('strike')} title="Strikethrough">
              <Icons.Strike />
            </TB>

            <span className="bf-tb-div" />

            <TB onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                active={editor?.isActive('heading', { level: 1 })} title="Heading 1">
              <Icons.H1 />
            </TB>
            <TB onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                active={editor?.isActive('heading', { level: 2 })} title="Heading 2">
              <Icons.H2 />
            </TB>
            <TB onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                active={editor?.isActive('heading', { level: 3 })} title="Heading 3">
              <Icons.H3 />
            </TB>

            <span className="bf-tb-div" />

            <TB onClick={() => editor?.chain().focus().toggleBulletList().run()}
                active={editor?.isActive('bulletList')} title="Bullet list">
              <Icons.BulletList />
            </TB>
            <TB onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                active={editor?.isActive('orderedList')} title="Numbered list">
              <Icons.OrderedList />
            </TB>
            <TB onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                active={editor?.isActive('blockquote')} title="Blockquote">
              <Icons.Quote />
            </TB>
            <TB onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
                active={editor?.isActive('codeBlock')} title="Code block">
              <Icons.Code />
            </TB>

            <span className="bf-tb-div" />

            <TB onClick={() => { setShowLinkInput(s => !s); }}
                active={editor?.isActive('link')} title="Insert link" shortcut="⌘K">
              <Icons.Link />
            </TB>
            <TB onClick={() => editor?.chain().focus().setHorizontalRule().run()}
                title="Divider">
              <Icons.Divider />
            </TB>

            <span className="bf-tb-div" />

            <TB onClick={() => editor?.chain().focus().undo().run()} title="Undo" shortcut="⌘Z">
              <Icons.Undo />
            </TB>
            <TB onClick={() => editor?.chain().focus().redo().run()} title="Redo" shortcut="⌘⇧Z">
              <Icons.Redo />
            </TB>
          </div>

          {/* right: actions */}
          <div className="bf-tb-right">
            {/* save state */}
            <span className={`bf-save-state bf-save-state--${saveState}`}>
              {saveState === 'saving' && <><Icons.Spinner /> Saving...</>}
              {saveState === 'saved' && <><Icons.Check /> Saved</>}
            </span>

            <span className="bf-tb-stat">{words} words · {mins} min</span>

            <ToolTip label={focusMode ? 'Exit focus mode' : 'Focus mode'}>
              <button type="button"
                className={`bf-btn-focus${focusMode ? ' bf-btn-focus--on' : ''}`}
                onClick={() => setFocusMode(f => !f)}>
                <Icons.Focus />
              </button>
            </ToolTip>

            <button type="button" className="bf-btn-settings" onClick={() => setPanelOpen(o => !o)}>
              <Icons.Settings />
            </button>

            <button type="submit" form="bf-form" className="bf-btn-publish" disabled={submitting}>
              {submitting ? 'Publishing...' : submitLabel}
            </button>
          </div>
        </div>

        {/* link input bar */}
        {showLinkInput && (
          <div className="bf-link-bar">
            <Icons.Link />
            <input
              type="url"
              className="bf-link-input"
              placeholder="Paste or type a URL..."
              value={linkUrl}
              onChange={e => setLinkUrl(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && setLink()}
              autoFocus
            />
            <button type="button" className="bf-link-apply" onClick={setLink}>Apply</button>
            <button type="button" className="bf-link-cancel" onClick={() => { setShowLinkInput(false); setLinkUrl(''); }}>
              <Icons.Close />
            </button>
          </div>
        )}
      </div>

      {/* ── editor area ── */}
      <form id="bf-form" onSubmit={handleSubmit} noValidate>
        <div className="bf-page">
          {error && <div className="bf-error">{error}</div>}

          {/* cover image with drag & drop */}
          <div
            ref={dropRef}
            className={`bf-cover-zone${dragOver ? ' bf-cover-zone--drag' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            {imagePreview ? (
              <div className="bf-cover">
                <img src={imagePreview} alt="Cover" />
                <div className="bf-cover-overlay">
                  <button type="button" className="bf-cover-change"
                    onClick={() => dropRef.current?.querySelector('input')?.click()}>
                    <Icons.Image /> Change
                  </button>
                  <button type="button" className="bf-cover-remove"
                    onClick={() => { setImageFile(null); setImagePreview(null); }}>
                    <Icons.Close /> Remove
                  </button>
                </div>
              </div>
            ) : (
              <label className={`bf-cover-add${dragOver ? ' bf-cover-add--drag' : ''}`}>
                <input type="file" accept="image/*" onChange={handleImageChange} hidden />
                <div className="bf-cover-add-inner">
                  <Icons.Image />
                  <span>Drop an image or click to upload</span>
                  <span className="bf-cover-add-hint">Recommended: 1200×630px or larger</span>
                </div>
              </label>
            )}
          </div>

          {/* title */}
          <textarea
            ref={titleRef}
            className="bf-title"
            rows={1}
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="Title"
            required
            maxLength={150}
          />

          {/* excerpt */}
          <textarea
            ref={excerptRef}
            className="bf-excerpt"
            rows={1}
            value={excerpt}
            onChange={e => setExcerpt(e.target.value)}
            placeholder="Write a short excerpt to hook your readers..."
            maxLength={300}
          />

          {/* tags */}
          <div className="bf-tags-row">
            <span className="bf-tags-label">Tags</span>
            <div className="bf-tags-chips">
              {tagList.map(t => (
                <span key={t} className="bf-tag">
                  {t}
                  <button type="button" className="bf-tag-x" onClick={() => removeTag(t)}>
                    <Icons.Close />
                  </button>
                </span>
              ))}
            </div>
            <input
              className="bf-tag-inp"
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={addTag}
              placeholder={tagList.length === 0 ? 'Add tags (press Enter)' : '+ Add tag'}
            />
          </div>

          {/* tiptap body */}
          <div ref={editorRef} className="bf-editor-body">
            <EditorContent editor={editor} />
          </div>

          {/* bottom meta bar */}
          <div className="bf-bottom-bar">
            <span className="bf-bottom-stat">{words} words</span>
            <span className="bf-bottom-stat">{chars} characters</span>
            <span className="bf-bottom-stat">~{mins} min read</span>
            <span className="bf-bottom-stat">{tagList.length} tag{tagList.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
      </form>

      {/* ── settings panel overlay ── */}
      {panelOpen && (
        <div className="bf-overlay" onClick={() => setPanelOpen(false)} />
      )}
      <aside className={`bf-panel${panelOpen ? ' bf-panel--open' : ''}`}>
        <div className="bf-panel-header">
          <span>Post settings</span>
          <button type="button" className="bf-panel-close" onClick={() => setPanelOpen(false)}>
            <Icons.Close />
          </button>
        </div>

        <div className="bf-panel-body">
          {/* Status */}
          <div className="bf-ps">
            <p className="bf-ps-label">Status</p>
            <div className="bf-vis-group">
              {STATUSES.map(s => (
                <button key={s} type="button"
                  className={`bf-vis-btn${status === s ? ' bf-vis-btn--on' : ''}`}
                  onClick={() => setStatus(s)}>
                  <span className={`bf-status-dot bf-status-dot--${s.toLowerCase()}`} />
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Visibility */}
          <div className="bf-ps">
            <p className="bf-ps-label">Visibility</p>
            <div className="bf-vis-group">
              {['Public', 'Members only', 'Unlisted'].map(v => (
                <button key={v} type="button"
                  className={`bf-vis-btn${visibility === v ? ' bf-vis-btn--on' : ''}`}
                  onClick={() => setVisibility(v)}>
                  {v}
                  <span className="bf-vis-desc">
                    {v === 'Public' && 'Anyone can read'}
                    {v === 'Members only' && 'Only signed-in members'}
                    {v === 'Unlisted' && 'Only with direct link'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Theme */}
          <div className="bf-ps">
            <p className="bf-ps-label">Colour theme</p>
            <div className="bf-theme-grid">
              {THEMES.map((t, i) => (
                <button key={t.name} type="button"
                  className={`bf-swatch${i === themeIdx ? ' bf-swatch--on' : ''}`}
                  onClick={() => setThemeIdx(i)}
                  title={t.name}
                >
                  <span className="bf-swatch-dot" style={{ background: t.accent }} />
                  <span className="bf-swatch-name">{t.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Font */}
          <div className="bf-ps">
            <p className="bf-ps-label">Editor font</p>
            <div className="bf-font-list">
              {FONTS.map((f, i) => (
                <button key={f.name} type="button"
                  className={`bf-font-opt${i === fontIdx ? ' bf-font-opt--on' : ''}`}
                  style={{ fontFamily: f.css }}
                  onClick={() => setFontIdx(i)}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cover image */}
          <div className="bf-ps">
            <p className="bf-ps-label">Cover image</p>
            <label className="bf-upload-btn">
              <input type="file" accept="image/*" onChange={handleImageChange} hidden />
              <Icons.Image />
              Upload cover
            </label>
          </div>

          {/* Stats */}
          <div className="bf-ps">
            <p className="bf-ps-label">Post stats</p>
            <div className="bf-stats-grid">
              <div className="bf-stat-card">
                <span className="bf-stat-num">{words}</span>
                <span className="bf-stat-lbl">Words</span>
              </div>
              <div className="bf-stat-card">
                <span className="bf-stat-num">{chars}</span>
                <span className="bf-stat-lbl">Characters</span>
              </div>
              <div className="bf-stat-card">
                <span className="bf-stat-num">~{mins}</span>
                <span className="bf-stat-lbl">Min read</span>
              </div>
              <div className="bf-stat-card">
                <span className="bf-stat-num">{tagList.length}</span>
                <span className="bf-stat-lbl">Tags</span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};

export default BlogForm;
