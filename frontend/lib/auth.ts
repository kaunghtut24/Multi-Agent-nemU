/**
 * JWT utilities for secure authentication
 */

export interface JWTPayload {
  sub: string;
  exp: number;
  iat: number;
}

/**
 * Get JWT token from localStorage
 */
export function getTokenFromStorage(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

/**
 * Get username from localStorage
 */
export function getUsernameFromStorage(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("username");
}

/**
 * Store JWT token and username
 */
export function storeAuth(token: string, username: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem("token", token);
  localStorage.setItem("username", username);
}

/**
 * Clear stored authentication
 */
export function clearAuth(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem("token");
  localStorage.removeItem("username");
}

/**
 * Create authorization header from token
 */
export function getAuthHeader(): Record<string, string> {
  const token = getTokenFromStorage();
  if (!token) return {};
  return { Authorization: `Bearer ${token}` };
}

/**
 * Verify token on server side (Node.js)
 */
export function verifyJWT(token: string, secret: string): JWTPayload | null {
  try {
    // Dynamic import of jsonwebtoken only on server
    const jwt = require("jsonwebtoken");
    const payload = jwt.verify(token, secret);
    return payload as JWTPayload;
  } catch (error) {
    console.error("JWT verification failed:", error);
    return null;
  }
}

/**
 * Extract user from request headers
 */
export function getUserFromRequest(req: Request): string | null {
  try {
    const auth = req.headers.get("authorization");
    if (!auth || !auth.startsWith("Bearer ")) return null;
    
    const token = auth.substring(7);
    const secret = process.env.JWT_SECRET;
    
    if (!secret) {
      console.warn("JWT_SECRET not set");
      return null;
    }
    
    const payload = verifyJWT(token, secret);
    return payload?.sub || null;
  } catch (error) {
    console.error("Error extracting user from request:", error);
    return null;
  }
}

/**
 * Middleware to check authentication
 */
export function requireAuth(req: Request): string {
  const user = getUserFromRequest(req);
  if (!user) {
    throw new Error("Unauthorized: No valid JWT token");
  }
  return user;
}
