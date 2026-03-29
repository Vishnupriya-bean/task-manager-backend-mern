import jwt from 'jsonwebtoken';
import User from '../models/User.js';

// Middleware to protect routes
export const protect = async (req, res, next) => {
    try {
        let token = req.headers.authorization;

        if (token && token.startsWith('Bearer ')) {
            const jwtToken = token.split(' ')[1];
            try {
                const decoded = jwt.verify(jwtToken, process.env.JWT_SECRET);
                req.user = await User.findById(decoded.id).select('-password');
                next();
            } catch (verifyError) {
                console.error('JWT verify error:', verifyError.message, 'token:', jwtToken);
                return res.status(401).json({ message: 'Token failed', error: verifyError.message });
            }
        } else {
            return res.status(401).json({ message: 'Not authorized, no token' });
        }
    } catch (error) {
        console.error('Auth middleware error:', error);
        res.status(401).json({ message: 'Token failed', error: error.message });
    }
};

//Middleware for Admin-only access
export const adminOnly = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ message: 'Access denied, admin only' });
    }
}


