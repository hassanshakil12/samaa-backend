import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import { fileURLToPath } from "url";
import logger from "./utils/logger.js";
import requestLogger from "./middleware/requestLogger.js";
import { connectDB, checkDBHealth } from "./config/database.js";
import authRoutes from "./routes/authRoutes.js";
import projectRoutes from "./routes/projectRoutes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet()); // Security headers
app.use(cors()); // Enable CORS
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies
app.use(requestLogger); // Custom request/response logger

// Serve static files (uploaded images)
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// Health check route
app.get("/", (req, res) => {
  const dbHealth = checkDBHealth();
  res.status(200).json({
    status: "OK",
    message: "Server is running",
    timestamp: new Date().toISOString(),
    database: dbHealth,
  });
});

// Health check endpoint
app.get("/health", (req, res) => {
  const dbHealth = checkDBHealth();
  const isHealthy = dbHealth.isConnected;

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "healthy" : "unhealthy",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: dbHealth,
  });
});

// API routes
app.get("/api", (req, res) => {
  res.json({
    message: "Welcome to Samaa Backend API",
    version: "1.0.0",
  });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Project routes
app.use("/api/projects", projectRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "Route not found",
    path: req.path,
  });
});

// Error handler
app.use((err, req, res, next) => {
  logger.error("Request error", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal Server Error",
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
});

// Initialize database connection and start server
const startServer = async () => {
  try {
    // Connect to database
    if (process.env.MONGODB_URI) {
      await connectDB();
      logger.info("✅ Database connection initialized");
    } else {
      logger.warn("⚠️  MONGODB_URI not set. Database connection skipped.");
    }

    // Start server
    app
      .listen(PORT, () => {
        try {
          logger.info(`🚀 Server is running on port ${PORT}`);
          logger.info(
            `📍 Environment: ${process.env.NODE_ENV || "development"}`
          );
          logger.info(`🌐 Health check: http://localhost:${PORT}/health`);
          logger.info(
            `📝 Logging level: ${
              process.env.LOG_LEVEL ||
              (process.env.NODE_ENV === "production" ? "INFO" : "DEBUG")
            }`
          );
          if (process.env.LOG_TO_FILE === "true") {
            logger.info(`📁 File logging enabled: logs/`);
          }
        } catch (logError) {
          // Fallback to console if logger fails
          const errorMsg =
            logError instanceof Error ? logError.message : String(logError);
          console.error(`Failed to log server start: ${errorMsg}`);
        }
      })
      .on("error", (error) => {
        const errorMsg = error instanceof Error ? error.message : String(error);
        logger.error(`Server failed to start: ${errorMsg}`);
        if (error instanceof Error && error.stack) {
          logger.error(`Stack trace: ${error.stack}`);
        }
        process.exit(1);
      });
  } catch (error) {
    logger.error("Failed to start server", error);
    process.exit(1);
  }
};

// Handle uncaught exceptions
process.on("uncaughtException", (error) => {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : undefined;

  logger.error(`Uncaught Exception: ${errorMessage}`);
  if (errorStack) {
    logger.error(`Stack trace: ${errorStack}`);
  }

  // Exit process after logging
  process.exit(1);
});

// Handle unhandled promise rejections
process.on("unhandledRejection", (reason, promise) => {
  let errorMessage = "Unhandled Promise Rejection";
  let errorStack = undefined;

  if (reason instanceof Error) {
    errorMessage = reason.message;
    errorStack = reason.stack;
  } else if (typeof reason === "object" && reason !== null) {
    try {
      errorMessage = JSON.stringify(reason);
    } catch (e) {
      errorMessage = String(reason);
    }
  } else {
    errorMessage = String(reason);
  }

  logger.error(`Unhandled Rejection: ${errorMessage}`);
  if (errorStack) {
    logger.error(`Stack trace: ${errorStack}`);
  }
});

// Start the application
startServer();

export default app;
