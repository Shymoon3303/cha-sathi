import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { query } from './db.js';
import { jwtSecret } from './config.js';
import { HttpError } from './errors.js';

// Compared against when the login is unknown, so both failures take the same time.
const dummyHash = bcrypt.hashSync('no-such-user', 10);

export async function login(loginId, password) {
  const { rows } = await query('SELECT * FROM users WHERE login_id = $1', [loginId.trim().toLowerCase()]);
  const user = rows[0];
  const ok = await bcrypt.compare(password, user?.password_hash || dummyHash);
  if (!user || !ok || !user.active) throw new HttpError(401, 'bad_credentials');
  await audit(query, user.id, 'login');
  const token = jwt.sign({ sub: user.id }, jwtSecret, { algorithm: 'HS256', expiresIn: '12h' });
  return { token, user: await publicUser(user) };
}

/** A worker's real name comes from their record, so erasing it there erases it everywhere. */
export async function publicUser({ id, name, role, worker_id }) {
  if (!worker_id) return { id, name, role };
  const { rows } = await query('SELECT name, worker_code, garden_id FROM workers WHERE id = $1', [worker_id]);
  return { id, role, worker_id, name: rows[0].name || rows[0].worker_code, worker_code: rows[0].worker_code };
}

export async function requireUser(req, _res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  let id;
  try {
    id = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] }).sub;
  } catch {
    throw new HttpError(401, 'signed_out');
  }
  // Read the user each time so a disabled account or changed role takes effect at once.
  const { rows } = await query('SELECT id, name, role, active, worker_id FROM users WHERE id = $1', [id]);
  if (!rows[0]?.active) throw new HttpError(401, 'signed_out');
  req.user = rows[0];
  next();
}

export const allow = (...roles) => (req, _res, next) => {
  if (!roles.includes(req.user.role)) throw new HttpError(403, 'not_allowed');
  next();
};

export const audit = (q, userId, action, detail = null) =>
  q('INSERT INTO audit_logs (user_id, action, detail) VALUES ($1, $2, $3)', [userId, action, detail]);
