import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import ws from "ws";
import * as schema from "@shared/schema";

// Detect if we're using Neon or standard PostgreSQL
const isNeonDb = process.env.DATABASE_URL?.includes("neon.tech") || false;
const isDockerEnvironment =
  process.env.NODE_ENV === "production" &&
  process.env.DATABASE_URL?.includes("rds.amazonaws.com");

if (isNeonDb) {
  // Configure Neon to use WebSockets only for Neon databases
  neonConfig.webSocketConstructor = ws;
  // Add additional configuration for timeouts
  (neonConfig as any).connectionTimeout = 10000;
}

// Ensure we have database connection for persistent storage
if (!process.env.DATABASE_URL) {
  console.error(
    "WARNING: DATABASE_URL environment variable not set. Application may not function correctly."
  );
}

// Initialize the database connection with better error handling
console.log("Initializing database connection...");

// Set up initial pool and db instances
let pool: Pool | postgres.Sql<{}>;
let db: ReturnType<typeof drizzle> | ReturnType<typeof drizzlePostgres>;
let fallbackMode = false;

// Function to create database connection with retries
const createDbConnection = async () => {
  let retries = 5;

  const attemptConnection = async () => {
    try {
      if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not defined");
      }

      console.log(
        `Connecting to database: ${
          isNeonDb ? "Neon" : "PostgreSQL"
        } (Docker: ${isDockerEnvironment})`
      );

      if (isDockerEnvironment || !isNeonDb) {
        // Use standard postgres-js for AWS RDS and non-Neon databases
        const sql = postgres(process.env.DATABASE_URL, {
          max: 5,
          idle_timeout: 30,
          connect_timeout: 10,
        });

        console.log(`Checking connection to PostgreSQL DB`);
        // Test the connection
        await sql`SELECT 1`;
        console.log("PostgreSQL database connection established successfully");

        const newDb = drizzlePostgres(sql, { schema });
        fallbackMode = false;
        return { pool: sql, db: newDb, fallbackMode };
      } else {
        // Use Neon serverless for Neon databases
        const newPool = new Pool({
          connectionString: process.env.DATABASE_URL,
          max: 5, // Limit connections to avoid overwhelming the database
          idleTimeoutMillis: 30000, // Close idle connections after 30 seconds
          connectionTimeoutMillis: 10000, // Connection timeout after 10 seconds
        });
        console.log(`Checking connection to Neon DB`);
        // Test the connection
        await newPool.query("SELECT 1");
        console.log("Neon database connection established successfully");

        const newDb = drizzle(newPool, { schema });
        fallbackMode = false;
        return { pool: newPool, db: newDb, fallbackMode };
      }
    } catch (err) {
      const error = err as Error;
      console.error("Database connection error:", error.message);

      if (retries > 0) {
        retries--;
        console.log(
          `Retrying database connection in 2 seconds... (${retries} attempts remaining)`
        );
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return attemptConnection();
      } else {
        console.error("All database connection attempts failed");

        // Create fallback in-memory database for essential functionality
        console.log(
          "Using fallback in-memory mode for essential functionality"
        );

        // Return a minimal working setup that won't throw errors
        const mockPool = {
          query: async () => ({ rows: [] }),
          connect: async () => ({ release: () => {} }),
          end: async () => {},
        } as unknown as Pool;

        fallbackMode = true;
        return {
          pool: mockPool,
          db: drizzle(mockPool, { schema }),
          fallbackMode: true,
        };
      }
    }
  };

  return attemptConnection();
};

// Initialize the connection immediately
let initPromise: Promise<void>;

const initializeDatabase = async () => {
  try {
    const dbConnection = await createDbConnection();
    pool = dbConnection.pool;
    db = dbConnection.db;
    fallbackMode = dbConnection.fallbackMode;
  } catch (err) {
    console.error("Failed to initialize database connection:", err);
    // Create an emergency fallback if initialization completely fails
    const mockPool = {
      query: async () => ({ rows: [] }),
      connect: async () => ({ release: () => {} }),
      end: async () => {},
    } as unknown as Pool;

    pool = mockPool;
    db = drizzle(mockPool, { schema });
    fallbackMode = true;
    console.warn("RUNNING IN EMERGENCY FALLBACK MODE");
  }

  if (fallbackMode) {
    console.warn(
      "RUNNING IN FALLBACK MODE: Database operations will be limited"
    );
  }

  // Set up a ping interval to keep connections alive and auto-reconnect if needed
  setInterval(async () => {
    try {
      if (isDockerEnvironment || !isNeonDb) {
        // For postgres-js, use different query syntax
        await (pool as postgres.Sql<{}>)`SELECT 1`;
      } else {
        // For Neon pools, use query method
        await (pool as Pool).query("SELECT 1");
      }
      if (process.env.NODE_ENV !== "production") {
        console.log("Database connection ping successful");
      }
    } catch (err) {
      console.error("Database ping failed:", err);

      // Attempt to reconnect
      console.log("Attempting to re-establish database connection...");
      try {
        const newConnection = await createDbConnection();
        pool = newConnection.pool;
        db = newConnection.db;
        fallbackMode = newConnection.fallbackMode;
      } catch (reconnectErr) {
        console.error("Failed to reconnect to database:", reconnectErr);
      }
    }
  }, 60000); // Ping every minute

  // Handle graceful shutdown
  process.on("SIGINT", async () => {
    console.log("Closing database pool...");
    try {
      if (isDockerEnvironment || !isNeonDb) {
        await (pool as postgres.Sql<{}>).end();
      } else {
        await (pool as Pool).end();
      }
    } catch (err) {
      console.error("Error closing database pool:", err);
    }
    console.log("Database pool closed");
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    console.log("Closing database pool...");
    try {
      if (isDockerEnvironment || !isNeonDb) {
        await (pool as postgres.Sql<{}>).end();
      } else {
        await (pool as Pool).end();
      }
    } catch (err) {
      console.error("Error closing database pool:", err);
    }
    console.log("Database pool closed");
    process.exit(0);
  });
};

// Start initialization
initPromise = initializeDatabase();

// Export function to ensure initialization is complete
export const ensureDbInitialized = () => initPromise;

// Export the database connection and type flags
export { pool, db, fallbackMode, isNeonDb, isDockerEnvironment };
