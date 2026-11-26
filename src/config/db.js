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

export async function connectDB() {
  try {
    if (!uri) {
      throw new Error("MONGODB_URI environment variable is missing.");
    }
    await client.connect();
    // Ping database to confirm connection
    await client.db(dbName).command({ ping: 1 });
    dbInstance = client.db(dbName);
    console.log(`✅ Successfully connected to MongoDB database: ${dbName}`);
    return dbInstance;
  } catch (error) {
    console.error(`❌ MongoDB connection failed: ${error.message}`);
    throw error;
  }
}

export function getDB() {
  if (!dbInstance) {
    throw new Error("Database not initialized. Call connectDB() first.");
  }
  return dbInstance;
}

export async function closeDB() {
  try {
    await client.close();
    console.log("MongoDB connection closed.");
  } catch (error) {
    console.error("Error closing MongoDB connection:", error.message);
  }
}
