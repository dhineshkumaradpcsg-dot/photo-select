// Cloudflare R2 (S3-compatible). SERVER ONLY: never import this in a "use client" file.
import {
  S3Client, GetObjectCommand, PutObjectCommand, PutObjectCommandInput,
  DeleteObjectsCommand, ListObjectsV2Command,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export const BUCKET = process.env.R2_BUCKET!;

let client: S3Client | null = null;
export function r2() {
  if (!client) {
    client = new S3Client({
      region: "auto",
      forcePathStyle: true, // https://<account>.r2.cloudflarestorage.com/<bucket>/<key>
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
      // R2 does not accept the new default checksum headers, so only use them when required
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return client;
}

// Where each file lives inside the bucket
export const keys = {
  original: (eventId: string, photoId: string) => `originals-tmp/${eventId}/${photoId}`,
  preview: (eventId: string, photoId: string) => `previews/${eventId}/${photoId}.jpg`,
  thumb: (eventId: string, photoId: string) => `thumbs/${eventId}/${photoId}.jpg`,
};

export function signedPut(key: string, contentType: string, seconds = 900) {
  return getSignedUrl(r2(), new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }), { expiresIn: seconds });
}
export function signedGet(key: string, seconds = 3600, downloadName?: string) {
  const safe = downloadName?.replace(/[^\w.\- ]/g, "_");
  return getSignedUrl(
    r2(),
    new GetObjectCommand({
      Bucket: BUCKET, Key: key,
      ...(safe ? { ResponseContentDisposition: `attachment; filename="${safe}"` } : {}),
    }),
    { expiresIn: seconds }
  );
}

export async function getBuffer(key: string) {
  const res = await r2().send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  return Buffer.from(await res.Body!.transformToByteArray());
}
export async function putBuffer(key: string, body: Buffer, contentType: string) {
  const input: PutObjectCommandInput = { Bucket: BUCKET, Key: key, Body: body, ContentType: contentType };
  await r2().send(new PutObjectCommand(input));
}

// List every object under a prefix (max 20 pages of 1000, so it can never run forever)
export async function listPrefix(prefix: string) {
  const out: { key: string; size: number }[] = [];
  let token: string | undefined;
  for (let i = 0; i < 20; i++) {
    const res = await r2().send(new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, ContinuationToken: token }));
    for (const o of res.Contents ?? []) if (o.Key) out.push({ key: o.Key, size: o.Size ?? 0 });
    if (!res.IsTruncated) break;
    token = res.NextContinuationToken;
  }
  return out;
}

export async function deleteKeys(list: string[]) {
  for (let i = 0; i < list.length; i += 1000) {
    const chunk = list.slice(i, i + 1000);
    await r2().send(new DeleteObjectsCommand({ Bucket: BUCKET, Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true } }));
  }
}

// Used when an event is deleted: removes all its files
export async function deleteEventFiles(eventId: string) {
  for (const prefix of [`originals-tmp/${eventId}/`, `previews/${eventId}/`, `thumbs/${eventId}/`]) {
    const found = await listPrefix(prefix);
    await deleteKeys(found.map((f) => f.key));
  }
}

export async function usageBytes(prefixes: string[]) {
  let total = 0;
  for (const p of prefixes) for (const f of await listPrefix(p)) total += f.size;
  return total;
}
