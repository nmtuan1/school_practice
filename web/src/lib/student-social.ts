export const STUDENT_SOCIAL_MESSAGE_MAX_LENGTH = 200;

export interface OnlineClassmate {
  id: string;
  fullName: string;
  avatarIcon: string;
  isTakingQuiz: boolean;
}

export interface StudentSocialNotification {
  id: string;
  fullName: string;
  avatarIcon: string;
  message: string;
  direction: "sent" | "received";
  statusMessage?: string;
}

export function isQuizPlayerPath(pathname: string): boolean {
  return /^\/quiz\/[^/]+\/?$/.test(pathname);
}

export function shouldSubmitSocialMessage(
  event: Pick<
    KeyboardEvent,
    "key" | "shiftKey" | "isComposing" | "keyCode"
  >,
): boolean {
  return (
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.isComposing &&
    event.keyCode !== 229
  );
}
