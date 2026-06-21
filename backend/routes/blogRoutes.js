const express = require('express');
const router = express.Router();
const {
  createBlog,
  getBlogs,
  getBlogById,
  getMyBlogs,
  updateBlog,
  deleteBlog,
} = require('../controllers/blogController');
const { protect } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

// Specific routes before "/:id" so "me" isn't treated as an ObjectId
router.get('/user/me', protect, getMyBlogs);

router.route('/')
  .get(getBlogs)
  .post(protect, upload.single('image'), createBlog);

router.route('/:id')
  .get(getBlogById)
  .put(protect, upload.single('image'), updateBlog)
  .delete(protect, deleteBlog);

module.exports = router;
