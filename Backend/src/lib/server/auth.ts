import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isStaffRole, type User } from "../types";
import { getSupabase } from "./supabase";

export const SESSION_COOKIE = "hocvui_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

interface SessionPayload {
  userId: string;
  expiresAt: number;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError("Dữ liệu gửi lên không phải JSON hợp lệ.", 400);
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ApiError("Dữ liệu gửi lên không hợp lệ.", 400);
  }
  return body as Record<string, unknown>;
}

function sessionSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("SESSION_SECRET cần được cấu hình với ít nhất 32 byte.");
  }
  return secret;
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createSession(userId: string, remember: boolean): {
  token: string;
  maxAge: number;
} {
  const maxAge = remember ? SESSION_TTL_SECONDS : 60 * 60 * 8;
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      expiresAt: Date.now() + maxAge * 1000,
    } satisfies SessionPayload),
  ).toString("base64url");
  return { token: `${payload}.${sign(payload)}`, maxAge };
}

function verifySession(token: string): SessionPayload | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;

  const expected = Buffer.from(sign(payload));
  const received = Buffer.from(signature);
  if (
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Partial<SessionPayload>;
    if (
      typeof parsed.userId !== "string" ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= Date.now()
    ) {
      return null;
    }
    return parsed as SessionPayload;
  } catch {
    return null;
  }
}

export function toUser(row: Record<string, unknown>): User {
  const role = row.role;
  if (role !== "student" && role !== "admin" && role !== "teacher") {
    throw new Error("Tài khoản có role không hợp lệ.");
  }
  return {
    id: String(row.id),
    username: String(row.username),
    fullName: String(row.full_name),
    avatarIcon: String(row.avatar_icon),
    grade: Number(row.grade),
    className: String(row.class_name),
    role,
    totalStars: Number(row.total_stars),
    isActive: Boolean(row.is_active),
    mustChangePassword: Boolean(row.must_change_password),
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : undefined,
    createdAt: String(row.created_at),
  };
}

export async function currentUser(
  allowTemporaryPassword = false,
): Promise<User> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = token ? verifySession(token) : null;
  if (!session) throw new ApiError("Vui lòng đăng nhập để tiếp tục.", 401);

  const { data, error } = await getSupabase()
    .from("users")
    .select(
      "id, username, full_name, avatar_icon, grade, class_name, role, total_stars, is_active, must_change_password, last_login_at, created_at",
    )
    .eq("id", session.userId)
    .maybeSingle();

  if (error) throw new Error(`Không thể xác thực tài khoản: ${error.message}`);
  if (!data || !data.is_active) {
    throw new ApiError("Tài khoản không tồn tại hoặc đang bị khóa.", 401);
  }
  const user = toUser(data);
  if (user.mustChangePassword && !allowTemporaryPassword) {
    throw new ApiError(
      "Bạn cần đổi mật khẩu tạm trước khi tiếp tục sử dụng ứng dụng.",
      403,
    );
  }
  return user;
}

export async function staffUser(): Promise<User> {
  const user = await currentUser();
  if (!isStaffRole(user.role)) {
    throw new ApiError("Bạn không có quyền thực hiện thao tác này.", 403);
  }
  return user;
}

export async function adminUser(): Promise<User> {
  const user = await currentUser();
  if (user.role !== "admin") {
    throw new ApiError("Bạn không có quyền thực hiện thao tác này.", 403);
  }
  return user;
}

export function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  console.error("API request failed:", error);
  if (
    error instanceof Error &&
    (error.message.startsWith("Chưa cấu hình ") ||
      error.message.startsWith("SESSION_SECRET"))
  ) {
    return Response.json({ error: error.message }, { status: 503 });
  }
  return Response.json(
    { error: "Không thể hoàn thành yêu cầu. Vui lòng thử lại." },
    { status: 500 },
  );
}
