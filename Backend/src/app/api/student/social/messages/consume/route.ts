import {
  ApiError,
  currentUser,
  errorResponse,
} from "@/lib/server/auth";
import { getSupabase } from "@/lib/server/supabase";

interface MessageRpcRow {
  id: string;
  sender_user_id: string;
  sender_full_name: string;
  sender_avatar_icon: string;
  message_body: string;
  created_at: string;
}

export async function POST() {
  try {
    const user = await currentUser();
    if (user.role !== "student") {
      throw new ApiError("Chỉ học sinh mới nhận được tin nhắn.", 403);
    }

    const { data, error } = await getSupabase().rpc(
      "claim_student_social_messages",
      { p_recipient_user_id: user.id },
    );
    if (error) throw new Error(error.message);

    return Response.json({
      messages: ((data ?? []) as MessageRpcRow[]).map((message) => ({
        id: String(message.id),
        senderId: String(message.sender_user_id),
        senderFullName: String(message.sender_full_name),
        senderAvatarIcon: String(message.sender_avatar_icon),
        message: String(message.message_body),
        createdAt: String(message.created_at),
      })),
    });
  } catch (error) {
    return errorResponse(error);
  }
}
