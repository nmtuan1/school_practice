"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { Avatar } from "@/components/ui/bits";
import { useApp } from "@/lib/store";
import { isStaffRole } from "@/lib/types";
import {
  isQuizPlayerPath,
  type OnlineClassmate,
  type StudentSocialNotification,
} from "@/lib/student-social";

interface PresenceResponse {
  students: OnlineClassmate[];
}

interface MessagesResponse {
  messages: {
    id: string;
    senderId: string;
    senderFullName: string;
    senderAvatarIcon: string;
    message: string;
  }[];
}

interface SendMessageResponse {
  queued: boolean;
}

interface StudentSocialContextValue {
  onlineClassmates: OnlineClassmate[];
  presenceLoading: boolean;
  error: string | null;
  notifications: StudentSocialNotification[];
  refreshPresence: (previewStudentId?: string) => Promise<void>;
  sendMessage: (
    recipient: OnlineClassmate,
    message: string,
    previewStudentId?: string,
  ) => Promise<void>;
  dismissNotification: (id: string) => void;
}

const StudentSocialContext =
  createContext<StudentSocialContextValue | null>(null);

const PRESENCE_HEARTBEAT_MS = 15_000;
const PRESENCE_REFRESH_MS = 7_000;
const MESSAGE_POLL_MS = 3_000;

async function requestJson<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
  });
  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;
  if (!response.ok) {
    throw new Error(payload?.error ?? "Không thể kết nối máy chủ.");
  }
  if (!payload) throw new Error("Máy chủ trả về dữ liệu không hợp lệ.");
  return payload;
}

function formatSocialError(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Không thể tải tin nhắn mới.";
}

function StudentSocialToast({
  notification,
  onDismiss,
  closeButtonRef,
}: {
  notification: StudentSocialNotification;
  onDismiss: () => void;
  closeButtonRef: (element: HTMLButtonElement | null) => void;
}) {
  const [focused, setFocused] = useState(false);
  const remainingMs = useRef(8_000);
  const timerStartedAt = useRef<number | null>(null);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (focused) return;

    timerStartedAt.current = Date.now();
    const timer = window.setTimeout(
      () => onDismissRef.current(),
      remainingMs.current,
    );
    return () => {
      window.clearTimeout(timer);
      if (timerStartedAt.current !== null) {
        remainingMs.current = Math.max(
          0,
          remainingMs.current - (Date.now() - timerStartedAt.current),
        );
        timerStartedAt.current = null;
      }
    };
  }, [focused]);

  return (
    <article
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        const nextTarget = event.relatedTarget;
        if (
          !(nextTarget instanceof Node) ||
          !event.currentTarget.contains(nextTarget)
        ) {
          setFocused(false);
        }
      }}
      className="pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-2xl border border-ink/10 bg-white px-4 py-3 shadow-raised"
    >
      <Avatar emoji={notification.avatarIcon} size={38} className="rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-black">
          {notification.direction === "received"
            ? notification.fullName
            : `Bạn → ${notification.fullName}`}
        </p>
        <p className="mt-0.5 break-words whitespace-pre-wrap text-[14px] font-semibold leading-snug">
          {notification.message}
        </p>
        {notification.statusMessage ? (
          <p className="mt-1 text-[11px] font-semibold text-ink/55">
            {notification.statusMessage}
          </p>
        ) : null}
      </div>
      <button
        ref={closeButtonRef}
        type="button"
        onClick={onDismiss}
        aria-label={`Đóng thông báo từ ${notification.fullName}`}
        className="grid size-10 shrink-0 place-items-center rounded-xl text-ink/55 transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <span aria-hidden>×</span>
      </button>
    </article>
  );
}

function StudentSocialNotifications({
  notifications,
  announcement,
  dismiss,
}: {
  notifications: StudentSocialNotification[];
  announcement: string;
  dismiss: (id: string) => void;
}) {
  const visibleNotifications = notifications.slice(0, 3);
  const closeButtons = useRef(new Map<string, HTMLButtonElement>());
  const restoreFocusTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (notifications.length === 0) {
      restoreFocusTo.current = null;
      return;
    }
    if (!restoreFocusTo.current && document.activeElement instanceof HTMLElement) {
      restoreFocusTo.current = document.activeElement;
    }
  }, [notifications.length]);

  const dismissNotification = (id: string) => {
    const index = visibleNotifications.findIndex(
      (notification) => notification.id === id,
    );
    const focused =
      closeButtons.current.get(id) === document.activeElement;
    const nextId =
      visibleNotifications[index + 1]?.id ??
      visibleNotifications[index - 1]?.id;

    dismiss(id);

    if (focused) {
      window.requestAnimationFrame(() => {
        const nextButton = nextId ? closeButtons.current.get(nextId) : null;
        if (nextButton) {
          nextButton.focus();
        } else if (restoreFocusTo.current?.isConnected) {
          restoreFocusTo.current.focus();
          restoreFocusTo.current = null;
        }
      });
    }
  };

  return (
    <>
      <div
        role="region"
        aria-label="Tin nhắn tạm thời"
        className="pointer-events-none fixed inset-x-3 bottom-24 z-[70] flex flex-col items-center gap-2 md:bottom-8"
      >
        {visibleNotifications.map((notification) => (
          <div key={notification.id} className="w-full max-w-md">
            <StudentSocialToast
              notification={notification}
              onDismiss={() => dismissNotification(notification.id)}
              closeButtonRef={(element) => {
                if (element) closeButtons.current.set(notification.id, element);
                else closeButtons.current.delete(notification.id);
              }}
            />
          </div>
        ))}
      </div>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </>
  );
}

export function StudentSocialProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser } = useApp();
  const pathname = usePathname() ?? "";
  const [onlineClassmates, setOnlineClassmates] = useState<OnlineClassmate[]>(
    [],
  );
  const [presenceLoading, setPresenceLoading] = useState(false);
  const [presenceError, setPresenceError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<
    StudentSocialNotification[]
  >([]);
  const [announcement, setAnnouncement] = useState("");
  const [sessionId, setSessionId] = useState("");
  const initialQuizState = isQuizPlayerPath(pathname);
  const [isTakingQuiz, setIsTakingQuiz] = useState(initialQuizState);
  const isTakingQuizRef = useRef(initialQuizState);
  const presenceLoadedRef = useRef(false);
  const notificationId = useRef(0);
  const presenceErrorRef = useRef("");
  const messageErrorRef = useRef("");
  const presenceScopeRef = useRef("");
  const presenceRequestId = useRef(0);

  useEffect(() => {
    const value = isQuizPlayerPath(pathname);
    isTakingQuizRef.current = value;
    setIsTakingQuiz(value);
  }, [pathname]);

  useEffect(() => {
    if (sessionId) return;
    const id = window.crypto.randomUUID();
    setSessionId(id);
  }, [sessionId]);

  useEffect(() => {
    presenceLoadedRef.current = false;
    setOnlineClassmates([]);
    setPresenceError(null);
    setMessageError(null);
    setNotifications([]);
    setAnnouncement("");
    presenceErrorRef.current = "";
    messageErrorRef.current = "";
  }, [currentUser?.id]);

  const refreshPresence = useCallback(
    async (previewStudentId?: string) => {
      if (
        currentUser?.role !== "student" &&
        !(isStaffRole(currentUser?.role) && previewStudentId)
      ) {
        return;
      }

      const scope = previewStudentId
        ? `preview:${previewStudentId}`
        : `user:${currentUser?.id ?? ""}`;
      if (presenceScopeRef.current !== scope) {
        presenceScopeRef.current = scope;
        presenceLoadedRef.current = false;
        setOnlineClassmates([]);
        setPresenceError(null);
        presenceErrorRef.current = "";
      }
      const requestId = ++presenceRequestId.current;
      if (!presenceLoadedRef.current) setPresenceLoading(true);
      try {
        const path = previewStudentId
          ? `/api/student/social/presence?previewStudentId=${encodeURIComponent(previewStudentId)}`
          : "/api/student/social/presence";
        const response = await requestJson<PresenceResponse>(path);
        if (requestId !== presenceRequestId.current) return;
        setOnlineClassmates(response.students);
        setPresenceError(null);
        presenceErrorRef.current = "";
      } catch (error) {
        if (requestId !== presenceRequestId.current) return;
        const message = formatSocialError(error);
        if (presenceErrorRef.current !== message) {
          console.error("Không thể tải danh sách học sinh online:", error);
          presenceErrorRef.current = message;
        }
        setPresenceError(message);
      } finally {
        if (requestId === presenceRequestId.current) {
          presenceLoadedRef.current = true;
          setPresenceLoading(false);
        }
      }
    },
    [currentUser?.id, currentUser?.role],
  );

  const sendHeartbeat = useCallback(async () => {
    if (currentUser?.role !== "student" || !sessionId) return;

    await requestJson<{ ok: boolean }>("/api/student/social/presence", {
      method: "POST",
      body: JSON.stringify({
        sessionId,
        isActive: document.visibilityState === "visible",
        isTakingQuiz: isTakingQuizRef.current,
      }),
    });
  }, [currentUser?.role, sessionId]);

  useEffect(() => {
    if (currentUser?.role !== "student" || !sessionId) return;

    let active = true;
    const heartbeat = async () => {
      try {
        await sendHeartbeat();
        if (active) {
          setPresenceError(null);
          presenceErrorRef.current = "";
        }
      } catch (error) {
        if (!active) return;
        const message = formatSocialError(error);
        if (presenceErrorRef.current !== message) {
          console.error("Không thể cập nhật trạng thái online:", error);
          presenceErrorRef.current = message;
        }
        setPresenceError(message);
      }
    };
    const interval = window.setInterval(
      () => void heartbeat(),
      PRESENCE_HEARTBEAT_MS,
    );
    const onVisibilityChange = () => void heartbeat();

    void heartbeat();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      void fetch("/api/student/social/presence", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
        keepalive: true,
      }).catch((error: unknown) => {
        console.error("Không thể kết thúc phiên online:", error);
      });
    };
  }, [currentUser?.id, currentUser?.role, sendHeartbeat, sessionId]);

  useEffect(() => {
    if (currentUser?.role === "student") void sendHeartbeat().catch((error) => {
      console.error("Không thể cập nhật trạng thái làm bài:", error);
    });
  }, [currentUser?.role, isTakingQuiz, sendHeartbeat]);

  useEffect(() => {
    if (currentUser?.role !== "student" || pathname !== "/dashboard") return;

    const refresh = () => {
      if (document.visibilityState === "visible") void refreshPresence();
    };
    const interval = window.setInterval(refresh, PRESENCE_REFRESH_MS);

    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [currentUser?.role, pathname, refreshPresence]);

  useEffect(() => {
    if (currentUser?.role !== "student") return;

    let active = true;
    const pollMessages = async () => {
      if (
        document.visibilityState !== "visible" ||
        isTakingQuizRef.current
      ) {
        return;
      }

      try {
        const response = await requestJson<MessagesResponse>(
          "/api/student/social/messages/consume",
          { method: "POST" },
        );
        if (!active || response.messages.length === 0) {
          if (active) {
            setMessageError(null);
            messageErrorRef.current = "";
          }
          return;
        }

        const incoming = response.messages.map((message) => ({
          id: message.id,
          fullName: message.senderFullName,
          avatarIcon: message.senderAvatarIcon,
          message: message.message,
          direction: "received" as const,
        }));
        setNotifications((previous) => [...previous, ...incoming]);
        setAnnouncement(
          incoming
            .map(
              (message) =>
                `Tin nhắn từ ${message.fullName}: ${message.message}`,
            )
            .join(". "),
        );
        setMessageError(null);
        messageErrorRef.current = "";
      } catch (error) {
        if (!active) return;
        const message = formatSocialError(error);
        if (messageErrorRef.current !== message) {
          console.error("Không thể nhận tin nhắn mới:", error);
          messageErrorRef.current = message;
        }
        setMessageError(message);
      }
    };

    const interval = window.setInterval(
      () => void pollMessages(),
      MESSAGE_POLL_MS,
    );
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void pollMessages();
    };

    void pollMessages();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [currentUser?.role, isTakingQuiz]);

  const sendMessage = useCallback(
    async (
      recipient: OnlineClassmate,
      rawMessage: string,
      previewStudentId?: string,
    ) => {
      const message = rawMessage.trim();
      if (
        !message ||
        Array.from(message).length > 200
      ) {
        throw new Error("Tin nhắn cần có nội dung và không dài quá 200 ký tự.");
      }
      if (
        currentUser?.role !== "student" &&
        !(isStaffRole(currentUser?.role) && previewStudentId)
      ) {
        throw new Error("Chỉ có thể gửi thử khi đang xem giao diện học sinh.");
      }
      if (currentUser?.role === "student" && previewStudentId) {
        throw new Error("Học sinh không thể dùng chế độ xem thử.");
      }

      const response = await requestJson<SendMessageResponse>(
        "/api/student/social/messages",
        {
          method: "POST",
          body: JSON.stringify({
            recipientId: recipient.id,
            message,
            ...(previewStudentId ? { previewStudentId } : {}),
          }),
        },
      );

      notificationId.current += 1;
      const notification: StudentSocialNotification = {
        id: `sent-${Date.now()}-${notificationId.current}`,
        fullName: recipient.fullName,
        avatarIcon: currentUser?.avatarIcon ?? recipient.avatarIcon,
        message,
        direction: "sent",
        statusMessage: response.queued
          ? "Tin nhắn sẽ hiện sau khi bạn ấy nộp bài."
          : "Đã gửi tin nhắn.",
      };
      setNotifications((previous) => [...previous, notification]);
      setAnnouncement(
        `Bạn đã gửi cho ${recipient.fullName}: ${message}${
          response.queued ? ". Tin nhắn sẽ hiện sau khi bạn ấy nộp bài." : ""
        }`,
      );
    },
    [currentUser?.avatarIcon, currentUser?.role],
  );

  const dismissNotification = useCallback((id: string) => {
    setNotifications((previous) =>
      previous.filter((notification) => notification.id !== id),
    );
  }, []);

  const value = useMemo<StudentSocialContextValue>(
    () => ({
      onlineClassmates,
      presenceLoading,
      error: presenceError ?? messageError,
      notifications,
      refreshPresence,
      sendMessage,
      dismissNotification,
    }),
    [
      dismissNotification,
      messageError,
      notifications,
      onlineClassmates,
      presenceError,
      presenceLoading,
      refreshPresence,
      sendMessage,
    ],
  );

  return (
    <StudentSocialContext.Provider value={value}>
      {children}
      {currentUser?.role === "student" || isStaffRole(currentUser?.role) ? (
        <StudentSocialNotifications
          notifications={notifications}
          announcement={announcement}
          dismiss={dismissNotification}
        />
      ) : null}
    </StudentSocialContext.Provider>
  );
}

export function useStudentSocial(): StudentSocialContextValue {
  const context = useContext(StudentSocialContext);
  if (!context) {
    throw new Error("useStudentSocial must be used inside StudentSocialProvider");
  }
  return context;
}
