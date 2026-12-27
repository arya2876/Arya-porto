import bcrypt from 'bcryptjs';
import { limiter } from './_lib/limit.js';
import { getSupabase, handleCors, generateToken, requireAuth, verifyAuth, jsonResponse, jsonError } from './_lib/supabase.js';

const OLD_DEFAULT = 'admin123'; // pernah tertulis di repo publik, jadi dianggap sudah diketahui orang
const tooMany = limiter(10, 600);

export default async function handler(req, res) {
    if (handleCors(req, res)) return;

    const supabase = getSupabase();
    const action = req.query.action || (req.method === 'GET' ? 'check' : 'login');

    try {
        switch (action) {
            case 'login': {
                const { username, password } = req.body || {};
                if (!username || !password) {
                    return jsonError(res, 'Username and password required', 400);
                }
                if (tooMany(req)) {
                    return jsonError(res, 'Too many attempts. Please wait 10 minutes.', 429);
                }

                const { data: user, error } = await supabase
                    .from('admin_users')
                    .select('*')
                    .eq('username', username)
                    .single();

                if (error || !user) {
                    return jsonError(res, 'Invalid username or password', 401);
                }

                const validPassword = await bcrypt.compare(password, user.password_hash);
                if (!validPassword) {
                    return jsonError(res, 'Invalid username or password', 401);
                }

                const token = generateToken({ id: user.id, username: user.username, name: user.full_name });
                return jsonResponse(res, {
                    success: true,
                    token,
                    weak: password === OLD_DEFAULT,
                    user: { id: user.id, username: user.username, name: user.full_name }
                });
            }

            case 'check': {
                const user = verifyAuth(req);
                if (!user) {
                    return jsonError(res, 'Not authenticated', 401);
                }
                return jsonResponse(res, { authenticated: true, user });
            }

            case 'logout': {
                return jsonResponse(res, { success: true, message: 'Logged out' });
            }

            case 'password': {
                const session = requireAuth(req, res);
                if (!session) return;
                const { current = '', next = '' } = req.body || {};
                if (next.length < 10 || next === current) {
                    return jsonError(res, 'The new password must be different and have at least 10 characters', 400);
                }
                if (tooMany(req)) {
                    return jsonError(res, 'Too many attempts. Please wait 10 minutes.', 429);
                }
                const { data: user } = await supabase.from('admin_users').select('password_hash').eq('id', session.id).single();
                if (!user || !(await bcrypt.compare(current, user.password_hash))) {
                    return jsonError(res, 'The current password is wrong', 403);
                }
                const { error } = await supabase
                    .from('admin_users')
                    .update({ password_hash: await bcrypt.hash(next, 10) })
                    .eq('id', session.id);
                if (error) return jsonError(res, error.message, 500);
                return jsonResponse(res, { success: true });
            }

            default:
                return jsonError(res, 'Invalid action', 400);
        }
    } catch (err) {
        return jsonError(res, err.message, 500);
    }
}
