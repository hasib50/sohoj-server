import { ObjectId } from "mongodb";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Wrap async route handlers so errors reach the error middleware
export const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export function paginate(q, defLimit = 9) {
  const page = Math.max(1, parseInt(q.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(q.limit) || defLimit));
  return { page, limit, skip: (page - 1) * limit };
}

export function oid(id) {
  if (!ObjectId.isValid(id)) throw new HttpError(400, "Invalid id");
  return new ObjectId(id);
}

export const str = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export const strArr = (a, max = 10, len = 300) =>
  Array.isArray(a) ? a.map((x) => str(typeof x === "string" ? x : x?.text, len)).filter(Boolean).slice(0, max) : [];

export function cleanText(v, min, max) {
  const t = str(v, max + 1);
  if (t.length < min) throw new HttpError(400, `Please enter at least ${min} characters.`);
  if (t.length > max) throw new HttpError(400, `Text is too long. Maximum ${max} characters.`);
  return t;
}
