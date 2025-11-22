import express from "express";
const router = express.Router();

// Import route modules here
// Example: import userRoutes from './users.js';

// Route definitions
router.get("/", (req, res) => {
  res.json({
    message: "API Routes",
    version: "1.0.0",
  });
});

// Mount route modules here
// Example: router.use('/users', userRoutes);

export default router;
