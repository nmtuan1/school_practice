import { describe, expect, it } from "vitest";
import {
  isAllowedImageUrl,
  MAX_IMAGE_SIZE_BYTES,
  validateQuizImageFile,
} from "./quiz-image-validation";

describe("quiz image validation", () => {
  it("accepts safe local paths and public HTTPS image URLs", () => {
    expect(isAllowedImageUrl("/images/g1/math/apple.png")).toBe(true);
    expect(
      isAllowedImageUrl(
        "https://images.example.com/photos/apple.webp?size=large",
      ),
    ).toBe(true);
  });

  it("rejects unsafe paths and invalid URLs", () => {
    expect(isAllowedImageUrl("/images/../private.png")).toBe(false);
    expect(
      isAllowedImageUrl(
        "http://images.example.com/apple.png",
      ),
    ).toBe(false);
    expect(
      isAllowedImageUrl(
        "https://user:password@images.example.com/apple.png",
      ),
    ).toBe(false);
    expect(isAllowedImageUrl("javascript:alert(1)")).toBe(false);
  });

  it("enforces allowed formats and the per-image size limit", () => {
    expect(validateQuizImageFile({ type: "image/png", size: 1024 })).toBeNull();
    expect(
      validateQuizImageFile({ type: "image/svg+xml", size: 1024 }),
    ).toMatch(/JPEG, PNG hoặc WebP/);
    expect(
      validateQuizImageFile({
        type: "image/jpeg",
        size: MAX_IMAGE_SIZE_BYTES + 1,
      }),
    ).toMatch(/tối đa 2 MB/);
  });
});
