import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./auth", () => ({
  ApiError: class ApiError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message);
    }
  },
}));

import {
  hasValidImageSignature,
  isAllowedQuizImageUrl,
  validateQuizImageUpload,
} from "./quiz-images";

const originalBucket = process.env.SUPABASE_STORAGE_BUCKET;
const originalSupabaseUrl = process.env.SUPABASE_URL;

afterEach(() => {
  if (originalBucket === undefined) {
    delete process.env.SUPABASE_STORAGE_BUCKET;
  } else {
    process.env.SUPABASE_STORAGE_BUCKET = originalBucket;
  }
  if (originalSupabaseUrl === undefined) {
    delete process.env.SUPABASE_URL;
  } else {
    process.env.SUPABASE_URL = originalSupabaseUrl;
  }
});

describe("quiz image server validation", () => {
  it("allows local images and only public URLs from the configured project bucket", () => {
    process.env.SUPABASE_STORAGE_BUCKET = "test-bucket";
    process.env.SUPABASE_URL = "https://project.supabase.co";

    expect(isAllowedQuizImageUrl("/images/g1/math/apple.png")).toBe(true);
    expect(
      isAllowedQuizImageUrl(
        "https://project.supabase.co/storage/v1/object/public/test-bucket/apple.png",
      ),
    ).toBe(true);
    expect(
      isAllowedQuizImageUrl(
        "https://other.supabase.co/storage/v1/object/public/test-bucket/apple.png",
      ),
    ).toBe(false);
    expect(isAllowedQuizImageUrl("/images/../private.png")).toBe(false);
    expect(
      isAllowedQuizImageUrl(
        "https://project.supabase.co/storage/v1/object/public/test-bucket/",
      ),
    ).toBe(false);
  });

  it("checks actual image signatures and rejects unsupported uploads", () => {
    expect(
      hasValidImageSignature(
        "image/png",
        Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe(true);
    expect(
      hasValidImageSignature("image/png", Uint8Array.from([0x00, 0x01, 0x02])),
    ).toBe(false);
    expect(validateQuizImageUpload("image/jpeg", 1024, true)).toBe("jpg");
    expect(() => validateQuizImageUpload("image/svg+xml", 1024, true)).toThrow(
      /JPEG, PNG hoặc WebP/,
    );
    expect(() => validateQuizImageUpload("image/png", 1024, false)).toThrow(
      /không đúng định dạng/,
    );
  });
});
