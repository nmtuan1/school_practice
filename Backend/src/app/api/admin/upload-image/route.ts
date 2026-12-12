import { randomUUID } from "node:crypto";
import {
  ApiError,
  errorResponse,
  staffUser,
} from "@/lib/server/auth";
import {
  getStorageBucketName,
  hasValidImageSignature,
  validateQuizImageUpload,
} from "@/lib/server/quiz-images";
import { getSupabase } from "@/lib/server/supabase";

export async function POST(request: Request) {
  try {
    const staff = await staffUser();
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new ApiError("Vui lòng chọn một tệp ảnh để tải lên.", 400);
    }

    const file = formData.get("file");
    if (!(file instanceof File)) {
      throw new ApiError("Vui lòng chọn một tệp ảnh để tải lên.", 400);
    }

    const signature = new Uint8Array(
      await file.slice(0, 12).arrayBuffer(),
    );
    const extension = validateQuizImageUpload(
      file.type,
      file.size,
      hasValidImageSignature(file.type, signature),
    );
    const bucket = getStorageBucketName();
    const path = `questions/${staff.id}/${randomUUID()}.${extension}`;
    const supabase = getSupabase();
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, file, {
        cacheControl: "31536000",
        contentType: file.type,
        upsert: false,
      });

    if (error) {
      console.error("Quiz image upload failed:", error);
      throw new ApiError(
        "Không thể tải ảnh lên Storage. Kiểm tra cấu hình bucket và thử lại.",
        502,
      );
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return Response.json({ imageUrl: data.publicUrl }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
