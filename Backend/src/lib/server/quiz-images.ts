import { ApiError } from "./auth";

export const MAX_QUIZ_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;

export const QUIZ_IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function getStorageBucketName(): string {
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim();
  if (!bucket) {
    throw new Error("Chưa cấu hình SUPABASE_STORAGE_BUCKET.");
  }
  return bucket;
}

export function isAllowedQuizImageUrl(imageUrl: string): boolean {
  if (imageUrl.startsWith("/images/")) {
    return (
      !imageUrl.includes("\\") &&
      !imageUrl.split("/").includes("..") &&
      !imageUrl.includes("?") &&
      !imageUrl.includes("#")
    );
  }

  const bucket = getStorageBucketName();
  let image: URL;
  let project: URL;
  try {
    image = new URL(imageUrl);
    project = new URL(
      process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    );
  } catch {
    return false;
  }

  const publicObjectPrefix = `/storage/v1/object/public/${bucket}/`;
  const objectPath = image.pathname.startsWith(publicObjectPrefix)
    ? image.pathname.slice(publicObjectPrefix.length)
    : "";
  const validObjectPath =
    objectPath.length > 0 &&
    objectPath.split("/").every((segment) => {
      try {
        const decoded = decodeURIComponent(segment);
        return (
          decoded.length > 0 &&
          decoded !== "." &&
          decoded !== ".." &&
          !decoded.includes("/") &&
          !decoded.includes("\\")
        );
      } catch {
        return false;
      }
    });

  return (
    image.protocol === "https:" &&
    image.origin === project.origin &&
    !image.username &&
    !image.password &&
    !image.search &&
    !image.hash &&
    validObjectPath
  );
}

export function hasValidImageSignature(
  mimeType: string,
  bytes: Uint8Array,
): boolean {
  if (mimeType === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  if (mimeType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  if (mimeType === "image/webp") {
    return (
      bytes.length >= 12 &&
      String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
    );
  }
  return false;
}

export function validateQuizImageUpload(
  mimeType: string,
  size: number,
  signatureIsValid: boolean,
): string {
  const extension = QUIZ_IMAGE_EXTENSIONS[mimeType];
  if (!extension) {
    throw new ApiError("Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.", 400);
  }
  if (size <= 0 || size > MAX_QUIZ_IMAGE_SIZE_BYTES) {
    throw new ApiError("Ảnh phải có dung lượng tối đa 2 MB.", 400);
  }
  if (!signatureIsValid) {
    throw new ApiError("Tệp tải lên không đúng định dạng ảnh đã chọn.", 400);
  }
  return extension;
}
