import type { TeacherCommentMessage } from "./types";

export function hasStaffComment(messages: TeacherCommentMessage[]): boolean {
  return messages.some(
    (message) =>
      message.authorRole === "admin" || message.authorRole === "teacher",
  );
}

export function messagesForAttempt(
  messages: TeacherCommentMessage[],
  attemptId: string,
): TeacherCommentMessage[] {
  return messages.filter((message) => message.attemptId === attemptId);
}
