import { env } from "./config/env.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import userRoutes from "./modules/users/user.routes.js";
import authRoutes from "./modules/auth/auth.routes.js";
import { prisma } from "./config/database.js";
import { csrfProtection } from "./middlewares/csrf.middleware.js";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import roleRoutes from "./modules/roles/role.routes.js";
import permissionRoutes from "./modules/permissions/permission.routes.js";
import categoryRoutes from "./modules/categories/category.routes.js";
import tagRoutes from "./modules/tags/tag.routes.js";
import articleRoutes from "./modules/articles/article.routes.js";
import authorRoutes from "./modules/authors/author.routes.js";
import mediaRoutes from "./modules/media/media.routes.js";

const app = express();

app.set("trust proxy", env.trustProxy);
app.set("json replacer", (_key: string, value: unknown) =>
  typeof value === "bigint" ? value.toString() : value,
);

app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.allowedOrigins.has(origin)) {
        callback(null, true);
        return;
      }

      callback(null, false);
    },
    credentials: true,
  }),
);

app.use(express.json({ limit: "2mb" }));

app.use(csrfProtection);


app.use("/api/v1/users", userRoutes);
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/roles", roleRoutes);
app.use("/api/v1/permissions", permissionRoutes);
app.use("/api/v1/categories", categoryRoutes);
app.use("/api/v1/tags", tagRoutes);
app.use("/api/v1/articles", articleRoutes);
app.use("/api/v1/authors", authorRoutes);
app.use("/api/v1/media", mediaRoutes);

// API health check
app.get("/api/v1/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Blog Platform API is running",
    timestamp: new Date().toISOString(),
  });
});

// Database health check
app.get("/api/v1/health/db", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: "Database connection successful",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed",
      database: "disconnected",
    });
  }
});


// Handle unknown routes with a JSON 404 response
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use(errorMiddleware);

const server = app.listen(env.port, () => {
  console.log(`API running at http://localhost:${env.port}`);
});

server.on("error", (error: NodeJS.ErrnoException) => {
  console.error("Failed to start API server:", error.message);
  process.exit(1);
});

let isShuttingDown = false;

const shutdown = (signal: NodeJS.Signals) => {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error("Forced shutdown after timeout.");
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  server.close(async (closeError) => {
    if (closeError) {
      console.error("Error closing HTTP server:", closeError);
      process.exitCode = 1;
    }

    try {
      await prisma.$disconnect();
    } catch (disconnectError) {
      console.error("Error disconnecting database:", disconnectError);
      process.exitCode = 1;
    } finally {
      clearTimeout(forceExitTimer);
    }
  });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
