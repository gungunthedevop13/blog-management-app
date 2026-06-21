const Blog = require('../models/Blog');

// @desc    Create a new blog post
// @route   POST /api/blogs
// @access  Private
const createBlog = async (req, res, next) => {
  try {
    const { title, content, tags } = req.body;

    if (!title || !content) {
      return res.status(400).json({ message: 'Title and content are required' });
    }

    const blog = await Blog.create({
      title,
      content,
      tags: tags ? tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
      image: req.file ? `/uploads/${req.file.filename}` : '',
      author: req.user._id,
    });

    const populatedBlog = await blog.populate('author', 'name email avatar');

    res.status(201).json({ blog: populatedBlog });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all blogs (paginated, optional search)
// @route   GET /api/blogs?page=1&limit=10&search=keyword
// @access  Public
const getBlogs = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search;

    const filter = search ? { $text: { $search: search } } : {};

    const [blogs, total] = await Promise.all([
      Blog.find(filter)
        .populate('author', 'name email avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Blog.countDocuments(filter),
    ]);

    res.status(200).json({
      blogs,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
        limit,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a single blog by ID
// @route   GET /api/blogs/:id
// @access  Public
const getBlogById = async (req, res, next) => {
  try {
    const blog = await Blog.findById(req.params.id).populate('author', 'name email avatar');

    if (!blog) {
      return res.status(404).json({ message: 'Blog not found' });
    }

    res.status(200).json({ blog });
  } catch (error) {
    next(error);
  }
};

// @desc    Get blogs belonging to the logged-in user
// @route   GET /api/blogs/user/me
// @access  Private
const getMyBlogs = async (req, res, next) => {
  try {
    const blogs = await Blog.find({ author: req.user._id })
      .populate('author', 'name email avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({ blogs });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a blog (owner only)
// @route   PUT /api/blogs/:id
// @access  Private
const updateBlog = async (req, res, next) => {
  try {
    const blog = await Blog.findById(req.params.id);

    if (!blog) {
      return res.status(404).json({ message: 'Blog not found' });
    }

    // Authorization: only the owner can edit
    if (blog.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to edit this blog' });
    }

    const { title, content, tags } = req.body;

    if (title) blog.title = title;
    if (content) blog.content = content;
    if (tags !== undefined) {
      blog.tags = tags.split(',').map((t) => t.trim()).filter(Boolean);
    }
    if (req.file) {
      blog.image = `/uploads/${req.file.filename}`;
    }

    await blog.save();
    const populatedBlog = await blog.populate('author', 'name email avatar');

    res.status(200).json({ blog: populatedBlog });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete a blog (owner only)
// @route   DELETE /api/blogs/:id
// @access  Private
const deleteBlog = async (req, res, next) => {
  try {
    const blog = await Blog.findById(req.params.id);

    if (!blog) {
      return res.status(404).json({ message: 'Blog not found' });
    }

    // Authorization: only the owner can delete
    if (blog.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to delete this blog' });
    }

    await blog.deleteOne();

    res.status(200).json({ message: 'Blog deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBlog,
  getBlogs,
  getBlogById,
  getMyBlogs,
  updateBlog,
  deleteBlog,
};
