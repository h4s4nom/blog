import { createHash } from "node:crypto";

// JSON object order is insignificant. Array order and string contents are significant.
export const canonicalMediaJson = (value: unknown): string => {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number" && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalMediaJson).join(",")}]`;
  if (typeof value === "object" && value !== null &&
      (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)) {
    return `{${Object.keys(value).sort().map((key) =>
      `${JSON.stringify(key)}:${canonicalMediaJson(Reflect.get(value, key))}`
    ).join(",")}}`;
  }
  throw new Error("Media reference source is not JSON");
};

const digest = (domain: string, value: string): string =>
  createHash("sha256").update(domain, "utf8").update(Buffer.from([0])).update(value, "utf8").digest("hex");

export const sourceFingerprint = (fields: Record<string, unknown>): string =>
  digest("media-source-v1", canonicalMediaJson(fields));

// The exact supplied value is hashed. URL mapping must never modify this input.
export const candidateFingerprint = (value: string): string =>
  digest("media-candidate-v1", value);
