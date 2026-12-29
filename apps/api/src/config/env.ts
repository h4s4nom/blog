import dotenv from "dotenv";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Load the root .env file once before reading process.env
const currentDir = dirname(fileURLToPath(import.meta.url));
dotenv.config({
  path: resolve(currentDir, "../../../../.env"),
});

const parsePort = (raw: string | undefined): number => {
  if (!raw || !raw.trim()) {
    return 4000;
  }

  const trimmed = raw.trim();

  if (!/^\d+$/.test(trimmed)) {
    throw new Error("API_PORT must be a positive integer between 1 and 65535");
  }

  const port = Number(trimmed);

  if (port < 1 || port > 65535) {
    throw new Error("API_PORT must be a positive integer between 1 and 65535");
  }

  return port;
};

const parseTrustProxy = (raw: string | undefined): number | false => {
  if (raw === undefined || raw.trim() === "") {
    return false;
  }

  const trimmed = raw.trim().toLowerCase();

  if (trimmed === "false") {
    return false;
  }

  if (trimmed === "true") {
    throw new Error(
      "TRUST_PROXY cannot be 'true'. Use 'false' or a non-negative integer hop count (e.g. '1').",
    );
  }

  if (!/^\d+$/.test(trimmed)) {
    throw new Error(
      "TRUST_PROXY must be 'false' or a non-negative integer hop count (e.g. '1').",
    );
  }

  const hops = Number(trimmed);

  return hops === 0 ? false : hops;
};

const parseHttpOrigin = (name: string, raw: string): string => {
  let parsed: URL;

  try {
    parsed = new URL(raw.trim());
  } catch {
    throw new Error(`${name} must be a valid HTTP or HTTPS URL`);
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`${name} must use the http:// or https:// protocol`);
  }

  return parsed.origin;
};

const parseAllowedOrigins = (isProduction: boolean): ReadonlySet<string> => {
  const origins = new Set<string>();

  if (!isProduction) {
    origins.add("http://localhost:3000");
    origins.add("http://localhost:3001");
  }

  if (process.env.WEB_URL && process.env.WEB_URL.trim() !== "") {
    origins.add(parseHttpOrigin("WEB_URL", process.env.WEB_URL));
  }

  if (process.env.ADMIN_URL && process.env.ADMIN_URL.trim() !== "") {
    origins.add(parseHttpOrigin("ADMIN_URL", process.env.ADMIN_URL));
  }

  if (isProduction && origins.size === 0) {
    throw new Error(
      "In production, at least one valid HTTP/HTTPS origin must be set in WEB_URL or ADMIN_URL.",
    );
  }

  return origins;
};

const nodeEnv = (process.env.NODE_ENV || "development").trim();
const isProduction = nodeEnv === "production";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is not defined");
}

export const env = {
  nodeEnv,
  isProduction,
  port: parsePort(process.env.API_PORT),
  databaseUrl,
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
    apiKey: process.env.CLOUDINARY_API_KEY?.trim(),
    apiSecret: process.env.CLOUDINARY_API_SECRET?.trim(),
  },
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  allowedOrigins: parseAllowedOrigins(isProduction),
} as const;
