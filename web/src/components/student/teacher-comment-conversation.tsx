"use client";

import { useState } from "react";
import { Check, MessageCircle, Pencil, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slab } from "@/components/ui/card";
import { TextAreaInput } from "@/components/ui/field";
import { formatDate } from "@/lib/scoring";
import { useToast } from "@/lib/toast";
import type { TeacherCommentMessage } from "@/lib/types";

export function TeacherCommentConversation({
  title,
  messages,
  viewer,
  canReply,
  onReply,
  onEdit,
  emptyMessage = "Chưa có trao đổi. Gửi nhận xét đầu tiên để bắt đầu.",
  className = "",
}: {
  title: string;
  messages: TeacherCommentMessage[];
  viewer: "student" | "staff";
  canReply: boolean;
  onReply: (message: string) => Promise<void>;
  onEdit?: (commentId: string, message: string) => Promise<void>;
  emptyMessage?: string;
  className?: string;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const { showToast } = useToast();

  const submitReply = async (event: React.FormEvent) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;

    setSending(true);
    setError(null);
    try {
      await onReply(message);
      setDraft("");
      showToast(
        viewer === "staff"
          ? "Đã gửi nhận xét thành công."
          : "Đã gửi phản hồi thành công.",
        "success",
      );
    } catch (replyError) {
      setError(
        replyError instanceof Error
          ? replyError.message
          : "Không thể gửi phản hồi.",
      );
    } finally {
      setSending(false);
    }
  };

  const startEdit = (message: TeacherCommentMessage) => {
    setEditingId(message.id);
    setEditDraft(message.message);
    setEditError(null);
  };

  const saveEdit = async () => {
    const message = editDraft.trim();
    if (!editingId || !message || editing || !onEdit) return;
    setEditing(true);
    setEditError(null);
    try {
      await onEdit(editingId, message);
      setEditingId(null);
      setEditDraft("");
      showToast("Đã cập nhật nhận xét.", "success");
    } catch (editFailure) {
      setEditError(
        editFailure instanceof Error
          ? editFailure.message
          : "Không thể cập nhật nhận xét.",
      );
    } finally {
      setEditing(false);
    }
  };

  return (
    <Slab className={`px-4 py-4 ${className}`}>
      <div className="flex items-center gap-2 text-[15px] font-black">
        <MessageCircle size={18} strokeWidth={2.5} aria-hidden />
        {title}
      </div>
      {messages.length > 0 ? (
        <div className="mt-3 space-y-2" aria-live="polite">
          {messages.map((message) => {
            const date = formatDate(message.createdAt);
            const isStudentMessage = message.authorRole === "student";
            const authorLabel =
              viewer === "student"
                ? isStudentMessage
                  ? "Bạn"
                  : "Thầy cô"
                : isStudentMessage
                  ? "Học sinh"
                  : message.authorRole === "admin"
                    ? "Quản trị viên"
                    : "Giáo viên";
            return (
              <div
                key={message.id}
                className={`rounded-xl px-3 py-2.5 ${
                  isStudentMessage ? "bg-sheet" : "bg-[#eef6ff]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-[12px] font-extrabold">
                    {authorLabel}
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="num text-[10.5px] font-semibold text-ink/45">
                      {date.date} {date.time}
                    </span>
                    {viewer === "staff" &&
                    !isStudentMessage &&
                    onEdit &&
                    editingId !== message.id ? (
                      <button
                        type="button"
                        onClick={() => startEdit(message)}
                        className="grid size-7 place-items-center rounded-lg text-ink/45 transition-colors hover:bg-white/70 hover:text-ink"
                        aria-label="Sửa nhận xét"
                      >
                        <Pencil size={14} strokeWidth={2.5} aria-hidden />
                      </button>
                    ) : null}
                  </div>
                </div>
                {editingId === message.id ? (
                  <div className="mt-2">
                    <TextAreaInput
                      label="Sửa nhận xét"
                      value={editDraft}
                      onChange={(event) => setEditDraft(event.target.value)}
                      maxLength={2000}
                      rows={3}
                      className="text-[13px]"
                    />
                    {editError ? (
                      <p
                        role="alert"
                        className="mt-1 text-[12px] font-bold text-err"
                      >
                        {editError}
                      </p>
                    ) : null}
                    <div className="mt-2 flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={editing}
                        onClick={() => {
                          setEditingId(null);
                          setEditDraft("");
                          setEditError(null);
                        }}
                      >
                        <X size={14} strokeWidth={2.5} aria-hidden />
                        Hủy
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={editing || !editDraft.trim()}
                        onClick={() => void saveEdit()}
                      >
                        <Check size={14} strokeWidth={2.5} aria-hidden />
                        {editing ? "Đang lưu…" : "Lưu"}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1 break-words whitespace-pre-wrap text-[13px] leading-relaxed font-semibold text-ink/80">
                    {message.message}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mt-2 text-[12px] font-semibold text-ink/50">
          {emptyMessage}
        </p>
      )}

      {canReply ? (
        <form className="mt-3 border-t border-ink/8 pt-3" onSubmit={submitReply}>
          <TextAreaInput
            label={viewer === "student" ? "Phản hồi thầy cô" : "Viết nhận xét"}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={2000}
            rows={3}
            className="text-[14px]"
            placeholder="Nhập nội dung…"
          />
          {error ? (
            <p className="mt-1 text-[12px] font-bold text-err" role="alert">
              {error}
            </p>
          ) : null}
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="num text-[11px] font-semibold text-ink/45">
              {draft.length}/2000 ký tự
            </span>
            <Button
              type="submit"
              size="sm"
              disabled={sending || !draft.trim()}
            >
              <Send size={14} strokeWidth={2.5} aria-hidden />
              {sending ? "Đang gửi…" : "Gửi"}
            </Button>
          </div>
        </form>
      ) : null}
    </Slab>
  );
}
