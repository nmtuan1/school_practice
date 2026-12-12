export const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
export const MAX_TOTAL_IMAGE_SIZE_BYTES = 20 * 1024 * 1024;

const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function isAllowedImageUrl(value: string): boolean {
  if (value.startsWith("/images/")) {
    return (
      !value.includes("\\") &&
      !value.split("/").includes("..") &&
      !value.includes("?") &&
      !value.includes("#")
    );
  }

  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.endsWith(".supabase.co") &&
      url.pathname.startsWith("/storage/v1/object/public/") &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname.split("/").filter(Boolean).length >= 6
    );
  } catch {
    return false;
  }
}

export function validateQuizImageFile(
  file: { type: string; size: number },
): string | null {
  if (!IMAGE_MIME_TYPES.has(file.type)) {
    return "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.";
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_SIZE_BYTES) {
    return "Ảnh phải có dung lượng tối đa 2 MB.";
  }
  return null;
}
