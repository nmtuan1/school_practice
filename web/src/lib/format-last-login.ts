export function formatLastLogin(lastLoginAt?: string): string {
  if (!lastLoginAt) return "Chưa từng đăng nhập";

  const date = new Date(lastLoginAt);
  if (Number.isNaN(date.getTime())) return "Không xác định";

  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);

  return `${formattedDate} (GMT+7)`;
}
