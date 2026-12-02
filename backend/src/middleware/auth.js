import jwt from "jsonwebtoken";

// Korumalı rotalardan önce çalışır: "Bu isteği gönderen kim?"
export function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  // "Bearer " ile başlamıyorsa (ya da hiç yoksa) -> 401
  if (typeof header !== "string" || !header.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: { message: "Authentication required" } });
  }

  const token = header.slice("Bearer ".length).trim();

  try {
    // decode değil verify: imzayı ve süreyi kontrol eder
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });
    if (!payload.sub) throw new Error("sub missing");
    req.user = { id: String(payload.sub) };
    next();
  } catch {
    // bozuk, sahte (başka secret) ya da süresi dolmuş token
    res.status(401).json({ error: { message: "Invalid or expired token" } });
  }
}
