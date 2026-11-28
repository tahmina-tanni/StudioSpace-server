import dns from "node:dns";
import { MongoClient } from "mongodb";
import dotenv from "dotenv";

dotenv.config();

// Ensure reliable SRV resolution across local Windows ISP/router resolvers
try {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch (dnsErr) {
  // If setting custom DNS servers fails, fallback silently to default resolver
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME || "studiospace";

if (!uri) {
  console.warn("⚠️ Warning: MONGODB_URI is not defined in environment variables.");
}

const client = new MongoClient(uri || "mongodb://localhost:27017");

let dbInstance = null;
let connectionPromise = null; // Mutex: prevents concurrent connect() races on cold starts

/**
 * getDB()
 * Async lazy-connect. Returns the shared Db instance, connecting on first call.
 * Safe across long-lived servers and serverless warm/cold starts.
 *
 * - Warm path: dbInstance already set → returned immediately.
 * - Cold path: connectionPromise not yet started → connect once and cache.
 * - Concurrent cold requests: all await the same connectionPromise (no duplicate connects).
 * - On failure: connectionPromise is reset so the next request can retry.
 */
export async function getDB() {
  if (dbInstance) return dbInstance;

  if (!connectionPromise) {
    if (!uri) {
      throw new Error("MONGODB_URI environment variable is missing.");
    }
    connectionPromise = client
      .connect()
      .then(async () => {
        // Ping database to confirm connection
        await client.db(dbName).command({ ping: 1 });
        dbInstance = client.db(dbName);
        console.log(`✅ Successfully connected to MongoDB database: ${dbName}`);
        return dbInstance;
      })
      .catch((error) => {
        // Reset so the next incoming request triggers a fresh connection attempt
        connectionPromise = null;
        console.error(`❌ MongoDB connection failed: ${error.message}`);
        throw error;
      });
  }

  return connectionPromise;
}

/**
 * connectDB()
 * Backward-compatible async wrapper around getDB().
 * Called by startServer() in index.js during long-lived server startup.
 * In Vercel serverless mode (VERCEL=1), startServer() is not called and
 * getDB() handles lazy connection automatically on the first request.
 */
export async function connectDB() {
  return getDB();
}

/**
 * closeDB()
 * Graceful shutdown — closes the shared MongoClient and resets state.
 * Only called by handleShutdown() in index.js (never invoked in Vercel serverless).
 */
export async function closeDB() {
  try {
    await client.close();
    dbInstance = null;
    connectionPromise = null;
    console.log("MongoDB connection closed.");
  } catch (error) {
    console.error("Error closing MongoDB connection:", error.message);
  }
}
