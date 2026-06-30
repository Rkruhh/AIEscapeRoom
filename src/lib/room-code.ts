export function generateRoomCode(subject: string): string {
  const prefix = subject.slice(0, 3).toUpperCase().replace(/\s/g, "");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const suffix = Array.from({ length: 3 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join("");
  return `${prefix}-${suffix}`;
}
