import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
// Storage helpers. Cloudflare R2 is the production backend (STORAGE_BACKEND=r2).
// When R2 is not selected, the legacy Forge-compatible upload proxy is used
// with AI_API_URL/AI_API_KEY (legacy BUILT_IN_FORGE_API_* aliases also work).

import { ENV } from "./_core/env";

type StorageConfig = { baseUrl: string; apiKey: string };

function getStorageConfig(): StorageConfig {
  const baseUrl = ENV.aiApiUrl;
  const apiKey = ENV.aiApiKey;

  if (!baseUrl || !apiKey) {
    throw new Error(
      "Storage proxy credentials missing: set STORAGE_BACKEND=r2 with R2_* variables, or set AI_API_URL and AI_API_KEY"
    );
  }

  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey };
}

function buildUploadUrl(baseUrl: string, relKey: string): URL {
  const url = new URL("v1/storage/upload", ensureTrailingSlash(baseUrl));
  url.searchParams.set("path", normalizeKey(relKey));
  return url;
}

async function buildDownloadUrl(
  baseUrl: string,
  relKey: string,
  apiKey: string
): Promise<string> {
  const downloadApiUrl = new URL(
    "v1/storage/downloadUrl",
    ensureTrailingSlash(baseUrl)
  );
  downloadApiUrl.searchParams.set("path", normalizeKey(relKey));
  const response = await fetch(downloadApiUrl, {
    method: "GET",
    headers: buildAuthHeaders(apiKey),
  });
  return (await response.json()).url;
}

function ensureTrailingSlash(value: string): string {
  return value.endsWith("/") ? value : `${value}/`;
}

function normalizeKey(relKey: string): string {
  return relKey.replace(/^\/+/, "");
}

function toFormData(
  data: Buffer | Uint8Array | string,
  contentType: string,
  fileName: string
): FormData {
  const blob =
    typeof data === "string"
      ? new Blob([data], { type: contentType })
      : new Blob([data as any], { type: contentType });
  const form = new FormData();
  form.append("file", blob, fileName || "file");
  return form;
}

function buildAuthHeaders(apiKey: string): HeadersInit {
  return { Authorization: `Bearer ${apiKey}` };
}

async function legacyStoragePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  const { baseUrl, apiKey } = getStorageConfig();
  const key = normalizeKey(relKey);
  const uploadUrl = buildUploadUrl(baseUrl, key);
  const formData = toFormData(data, contentType, key.split("/").pop() ?? key);
  const response = await fetch(uploadUrl, {
    method: "POST",
    headers: buildAuthHeaders(apiKey),
    body: formData,
  });

  if (!response.ok) {
    const message = await response.text().catch(() => response.statusText);
    throw new Error(
      `Storage upload failed (${response.status} ${response.statusText}): ${message}`
    );
  }
  const url = (await response.json()).url;
  return { key, url };
}

async function legacyStorageGet(
  relKey: string
): Promise<{ key: string; url: string }> {
  const { baseUrl, apiKey } = getStorageConfig();
  const key = normalizeKey(relKey);
  return {
    key,
    url: await buildDownloadUrl(baseUrl, key, apiKey),
  };
}

// ---------------------------------------------------------------------------
// S3-compatible object storage. Supports Cloudflare R2 and Backblaze B2.
// Select with STORAGE_BACKEND=r2 or STORAGE_BACKEND=s3. Existing legacy
// Forge-compatible storage remains available when neither is selected.
// ---------------------------------------------------------------------------

function usingObjectStorage(): boolean {
  return process.env.STORAGE_BACKEND === "r2" || process.env.STORAGE_BACKEND === "s3";
}

let objectStorageClient: S3Client | null = null;

function objectStorageClientForBackend(): S3Client {
  if (!objectStorageClient) {
    const backend = process.env.STORAGE_BACKEND;
    const isR2 = backend === "r2";
    const accountId = process.env.R2_ACCOUNT_ID;
    const endpoint = isR2
      ? (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "")
      : process.env.S3_ENDPOINT;
    const region = isR2 ? "auto" : (process.env.S3_REGION || "us-east-1");
    const accessKeyId = isR2 ? process.env.R2_ACCESS_KEY_ID : process.env.S3_ACCESS_KEY_ID;
    const secretAccessKey = isR2 ? process.env.R2_SECRET_ACCESS_KEY : process.env.S3_SECRET_ACCESS_KEY;
    if (!endpoint || !accessKeyId || !secretAccessKey) {
      throw new Error(
        isR2
          ? "R2 storage misconfigured: set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY"
          : "S3 storage misconfigured: set S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY"
      );
    }
    objectStorageClient = new S3Client({
      region,
      endpoint,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials: { accessKeyId, secretAccessKey },
    });
  }
  return objectStorageClient;
}

function objectStorageBucket(): string {
  const bucket = process.env.STORAGE_BACKEND === "r2"
    ? process.env.R2_BUCKET
    : process.env.S3_BUCKET;
  if (!bucket) {
    throw new Error(
      process.env.STORAGE_BACKEND === "r2"
        ? "R2 storage misconfigured: set R2_BUCKET"
        : "S3 storage misconfigured: set S3_BUCKET"
    );
  }
  return bucket;
}

/** Stable app-relative URL. Persisting this is safe; the signed URL is only issued on request. */
export function storageAppPath(key: string): string {
  return `/storage/${normalizeKey(key)}`;
}

export async function storagePut(
  relKey: string,
  data: Buffer | Uint8Array | string,
  contentType = "application/octet-stream"
): Promise<{ key: string; url: string }> {
  if (!usingObjectStorage()) return legacyStoragePut(relKey, data, contentType);
  const key = normalizeKey(relKey);
  await objectStorageClientForBackend().send(
    new PutObjectCommand({
      Bucket: objectStorageBucket(),
      Key: key,
      Body: typeof data === "string" ? Buffer.from(data) : data,
      ContentType: contentType,
    })
  );
  return { key, url: storageAppPath(key) };
}

export async function storageGet(
  relKey: string
): Promise<{ key: string; url: string }> {
  if (!usingObjectStorage()) return legacyStorageGet(relKey);
  const key = normalizeKey(relKey);
  const url = await getSignedUrl(
    objectStorageClientForBackend(),
    new GetObjectCommand({ Bucket: objectStorageBucket(), Key: key }),
    { expiresIn: 300 }
  );
  return { key, url };
}
