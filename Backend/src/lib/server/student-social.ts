export const STUDENT_SOCIAL_MESSAGE_MAX_LENGTH = 200;
export const STUDENT_SOCIAL_ONLINE_WINDOW_SECONDS = 45;

export interface StudentSocialIdentity {
  role: string;
  grade: number;
  className: string;
  isActive: boolean;
}

const SESSION_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidStudentSocialSessionId(
  value: unknown,
): value is string {
  return typeof value === "string" && SESSION_ID_PATTERN.test(value);
}

export function normalizeStudentSocialMessage(
  value: unknown,
): string | null {
  if (typeof value !== "string") return null;

  const message = value.trim();
  if (
    message.length === 0 ||
    Array.from(message).length > STUDENT_SOCIAL_MESSAGE_MAX_LENGTH
  ) {
    return null;
  }

  return message;
}

export function canMessageStudentClassmate(
  sender: StudentSocialIdentity,
  recipient: StudentSocialIdentity,
): boolean {
  return (
    sender.role === "student" &&
    sender.isActive &&
    recipient.role === "student" &&
    recipient.isActive &&
    sender.grade === recipient.grade &&
    sender.className === recipient.className
  );
}
