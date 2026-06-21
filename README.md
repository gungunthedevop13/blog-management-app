# Marginalia — Full Stack Blog Management System

A complete blog platform: React frontend, Node.js/Express backend, MongoDB database, JWT auth, image uploads, and full CRUD with ownership-based authorization.

## Stack

- **Frontend:** React 19 + Vite, React Router, Axios
- **Backend:** Node.js, Express, Mongoose
- **Auth:** JWT + bcrypt password hashing
- **Uploads:** Multer (local disk storage)
- **Database:** MongoDB

## Project structure

```
blog-app/
├── backend/
│   ├── config/db.js              MongoDB connection
│   ├── controllers/              auth + blog request handlers
│   ├── middleware/                JWT auth, Multer upload, error handling
│   ├── models/                    User, Blog, Comment (comments schema is ready, routes not wired up yet)
│   ├── routes/                    auth + blog API routes
│   ├── uploads/                   uploaded images served at /uploads
│   └── server.js                  app entry point
└── frontend/
    └── src/
        ├── api/                   axios instance + API call helpers
        ├── components/            Navbar, BlogCard, BlogForm, ProtectedRoute, etc.
        ├── context/                AuthContext (global user/token state)
        └── pages/                  Home, Login, Signup, Dashboard, Profile, Blog detail/create/edit
```

## Setup

### 1. Database
You need a running MongoDB instance — either local or [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) (free tier works fine).

### 2. Backend
```bash
cd backend
cp .env.example .env
# edit .env: set MONGO_URI to your MongoDB connection string,
# and set JWT_SECRET to a long random string
npm install
npm run dev
```
Backend runs on `http://localhost:5000` by default. Visit `http://localhost:5000/api/health` to confirm it's up.

### 3. Frontend
```bash
cd frontend
cp .env.example .env
# edit .env if your backend isn't on localhost:5000
npm install
npm run dev
```
Frontend runs on `http://localhost:5173` by default.

## What's implemented

**Auth**
- Signup / login with bcrypt-hashed passwords
- JWT issued on login/signup, sent as `Authorization: Bearer <token>` on every request
- Protected routes via middleware that verifies the token and attaches the user
- Profile view/edit (name, bio, avatar upload)

**Blogs**
- Full CRUD: create, list (paginated + searchable), view, edit, delete
- Image upload on create/edit via Multer, served statically from `/uploads`
- **Ownership enforcement:** only the blog's author can edit or delete it — checked server-side in the controller, not just hidden in the UI
- "My posts" dashboard view

**Frontend**
- React Router with a `ProtectedRoute` wrapper for auth-gated pages
- Global auth state via Context, with token persisted in `localStorage`
- Axios interceptor auto-attaches the JWT and auto-logs-out on a 401
- Responsive layout

## Not yet wired up (by design, for now)

The `Comment` model exists in `backend/models/Comment.js` with `parentComment` support for nested replies, but there are no comment routes/controllers or frontend UI yet. This was a deliberate sequencing choice — core CRUD + auth first, comments as a follow-up — see the model's structure for how nesting is intended to work when you add it.

## Extending to nested comments (when ready)

1. Add `commentController.js` (create, list-by-blog, delete — with the same ownership-check pattern used in `blogController.js`)
2. Add `commentRoutes.js`, mount at `/api/comments`
3. On the frontend: fetch comments for a blog in `BlogDetailPage`, build a recursive `<Comment>` component that renders `replies` by filtering on `parentComment`

## Security notes for production use

- Change `JWT_SECRET` to a long, random value — never commit the real one
- This setup stores uploaded images on local disk; for real deployment, consider object storage (S3, Cloudinary, etc.) since local disk doesn't survive most hosting platforms' redeploys
- Add rate limiting on `/api/auth/login` to slow down brute-force attempts before going to production
