"use client";

import { useEffect, useState } from "react";
import { Avatar } from "@/components/ui/bits";
import { useToast } from "@/lib/toast";
import {
  shouldSubmitSocialMessage,
  STUDENT_SOCIAL_MESSAGE_MAX_LENGTH,
  type OnlineClassmate,
} from "@/lib/student-social";
import { useStudentSocial } from "./student-social-provider";

const GREETING = "👋 Xin chào bạn!";

export function StudentSocialPanel({
  previewStudentId,
}: {
  previewStudentId?: string;
}) {
  const {
    onlineClassmates,
    presenceLoading,
    error,
    refreshPresence,
    sendMessage,
  } = useStudentSocial();
  const { showToast } = useToast();
  const [activeRecipientId, setActiveRecipientId] = useState<string | null>(
    null,
  );
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!previewStudentId) return;

    const refresh = () => {
      if (document.visibilityState === "visible") {
        void refreshPresence(previewStudentId);
      }
    };
    const interval = window.setInterval(refresh, 7_000);

    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [previewStudentId, refreshPresence]);

  const send = async (
    recipient: OnlineClassmate,
    message: string,
    resetComposer: boolean,
  ) => {
    setSending(true);
    try {
      await sendMessage(recipient, message, previewStudentId);
      if (resetComposer) {
        setDraft("");
        setActiveRecipientId(null);
      }
    } catch (sendError) {
      showToast(
        sendError instanceof Error
          ? sendError.message
          : "Không thể gửi tin nhắn.",
        "error",
      );
    } finally {
      setSending(false);
    }
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const recipient = onlineClassmates.find(
      (student) => student.id === activeRecipientId,
    );
    if (!recipient || !draft.trim()) return;
    void send(recipient, draft, true);
  };

  return (
    <section
      aria-labelledby="online-classmates-heading"
      className="mt-4 rounded-card border border-[#cfe3f4] bg-white p-3.5 shadow-lift md:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2
            id="online-classmates-heading"
            className="text-[18px] leading-tight font-black md:text-[21px]"
          >
            Bạn cùng lớp đang online
          </h2>
          <p className="mt-1 text-[12px] font-semibold text-ink/55">
            {previewStudentId
              ? "Chế độ thử: người nhận sẽ thấy tin nhắn từ tài khoản quản trị đang đăng nhập."
              : "Gửi lời chào hoặc tin nhắn ngắn; tin nhắn sẽ tự biến mất."}
          </p>
        </div>
        <span
          className="rounded-full bg-[#eef7ff] px-3 py-1.5 text-[12px] font-extrabold text-[#1e5b87]"
          aria-live="polite"
        >
          {onlineClassmates.length} bạn
        </span>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-err/20 bg-[#fdeeef] px-3 py-2.5 text-[12px] font-bold text-[#a8172a]"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void refreshPresence()}
            className="min-h-10 rounded-lg px-3 underline underline-offset-2"
          >
            Thử tải lại
          </button>
        </div>
      ) : null}

      {onlineClassmates.length === 0 ? (
        <p
          role="status"
          className="mt-3 rounded-xl bg-[#f8fafc] px-3 py-4 text-center text-[13px] font-semibold text-ink/55"
        >
          {presenceLoading
            ? "Đang tìm bạn cùng lớp online…"
            : "Chưa có bạn nào trong lớp đang online."}
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
          {onlineClassmates.map((student) => {
            const isComposerOpen = activeRecipientId === student.id;
            return (
              <li
                key={student.id}
                className="min-w-0 rounded-xl border border-ink/8 bg-[#fbfcfe] p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar
                    emoji={student.avatarIcon}
                    size={40}
                    className="rounded-xl"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-extrabold">
                      {student.fullName}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-bold text-ink/55">
                      <span
                        className={`size-2 shrink-0 rounded-full ${
                          student.isTakingQuiz
                            ? "bg-amber-400"
                            : "bg-emerald-500"
                        }`}
                        aria-hidden
                      />
                      {student.isTakingQuiz
                        ? "Đang làm bài · tin nhắn sẽ hiện sau khi nộp"
                        : "Đang online"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void send(student, GREETING, false)}
                    aria-label={`Gửi lời chào tới ${student.fullName}`}
                    className="min-h-11 shrink-0 rounded-xl bg-[#eaf4fc] px-3 text-[12px] font-extrabold text-[#1e5b87] transition-colors hover:bg-[#d8ebfa] disabled:opacity-50"
                  >
                    Chào 👋
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => {
                      setActiveRecipientId((current) =>
                        current === student.id ? null : student.id,
                      );
                      setDraft("");
                    }}
                    aria-expanded={isComposerOpen}
                    aria-controls={`student-social-compose-${student.id}`}
                    className="min-h-11 shrink-0 rounded-xl border border-ink/10 bg-white px-3 text-[12px] font-extrabold text-ink/75 transition-colors hover:bg-ink/5 disabled:opacity-50"
                  >
                    Nhắn tin
                  </button>
                </div>

                {isComposerOpen ? (
                  <form
                    id={`student-social-compose-${student.id}`}
                    onSubmit={submit}
                    className="mt-3 border-t border-ink/8 pt-3"
                  >
                    <label
                      htmlFor={`student-social-message-${student.id}`}
                      className="mb-1.5 block text-[12px] font-bold"
                    >
                      Tin nhắn gửi cho {student.fullName}
                    </label>
                    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                      <input
                        id={`student-social-message-${student.id}`}
                        name="message"
                        type="text"
                        autoComplete="off"
                        maxLength={STUDENT_SOCIAL_MESSAGE_MAX_LENGTH * 2}
                        value={draft}
                        onChange={(event) => setDraft(event.target.value)}
                        onKeyDown={(event) => {
                          if (!shouldSubmitSocialMessage(event.nativeEvent)) {
                            return;
                          }
                          event.preventDefault();
                          event.currentTarget.form?.requestSubmit();
                        }}
                        aria-describedby={`student-social-message-hint-${student.id}`}
                        className="min-h-12 min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-3 text-base font-semibold text-ink outline-offset-2 focus-visible:outline-2 focus-visible:outline-[#2563eb]"
                      />
                      <button
                        type="submit"
                        disabled={sending || !draft.trim()}
                        className="min-h-12 rounded-xl bg-[#1e5b87] px-4 text-[13px] font-extrabold text-white transition-colors hover:bg-[#17496e] disabled:opacity-50"
                      >
                        Gửi
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveRecipientId(null);
                          setDraft("");
                        }}
                        className="min-h-12 rounded-xl px-3 text-[12px] font-bold text-ink/55 hover:bg-ink/5"
                      >
                        Hủy
                      </button>
                    </div>
                    <p
                      id={`student-social-message-hint-${student.id}`}
                      className="mt-1.5 text-[11px] font-semibold text-ink/50"
                    >
                      Tối đa {STUDENT_SOCIAL_MESSAGE_MAX_LENGTH} ký tự ·{" "}
                      {Array.from(draft).length}/
                      {STUDENT_SOCIAL_MESSAGE_MAX_LENGTH}
                    </p>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
