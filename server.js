const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static('public'));

// MongoDB Connection - Replace with your connection string
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dimiit';

mongoose.connect(MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Schemas
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const commentSchema = new mongoose.Schema({
  email: { type: String, required: true },
  content: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});

const postSchema = new mongoose.Schema({
  content: { type: String, required: true },
  email: { type: String, required: true },
  likes: { type: Number, default: 0 },
  likedBy: [{ type: String }],
  comments: [commentSchema],
  audio: { type: String, default: null },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Post = mongoose.model('Post', postSchema);

// Helper function to validate IIT email
const isIITEmail = (email) => {
  return email.endsWith('.ac.in');
};

// Routes

// Signup
app.post('/signup', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!isIITEmail(email)) {
      return res.status(400).json({ error: 'Only .ac.in emails allowed' });
    }
    
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ email, password: hashedPassword });
    await user.save();
    
    res.status(201).json({ message: 'User created', email });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ error: 'User not found' });
    }
    
    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return res.status(400).json({ error: 'Invalid password' });
    }
    
    res.json({ message: 'Login successful', email });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create Post
app.post('/post', async (req, res) => {
  try {
    const { content, email, audio } = req.body;
    
    const post = new Post({
      content,
      email,
      audio: audio || null
    });
    
    await post.save();
    res.status(201).json(post);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get All Posts
app.get('/posts', async (req, res) => {
  try {
    const posts = await Post.find().sort({ createdAt: -1 });
    res.json(posts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Like Post
app.post('/like', async (req, res) => {
  try {
    const { postId, email } = req.body;
    
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }
    
    if (post.likedBy.includes(email)) {
      return res.status(400).json({ error: 'Already liked' });
    }
    
    post.likes += 1;
    post.likedBy.push(email);
    await post.save();
    
    res.json({ likes: post.likes, likedBy: post.likedBy });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add Comment
app.post('/comment', async (req, res) => {
  try {
    const { postId, email, content } = req.body;
    
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }
    
    const comment = { email, content };
    post.comments.push(comment);
    await post.save();
    
    res.status(201).json(post.comments);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});