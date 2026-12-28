import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { tStatic } from '../locales';
import { removeAllSavedBooks } from './savedBooks';

const AuthContext = createContext();

// Safely parses a fetch Response as JSON. If the body isn't valid JSON
// (e.g. the server crashed and returned a plain-text/HTML error page),
// this throws a readable error instead of letting `res.json()` throw a
// raw "Unexpected token" SyntaxError.
async function parseJsonResponse(res) {
    const text = await res.text();
    if (!text) return {};
    try {
        return JSON.parse(text);
    } catch {
        throw new Error(
            res.ok ? tStatic('admin.errors.unexpectedResponse') : tStatic('admin.errors.requestFailed')
        );
    }
}

export const AuthProvider = ({ children }) => {
    const [authenticated, setAuthenticated] = useState(null);
    const [loading, setLoading] = useState(true);
    const [unreachable, setUnreachable] = useState(false); // no internet, so it isn't known whether you are signed in

    const checkSession = useCallback(async () => {
        try {
            const res = await fetch('/api/auth/session', { credentials: 'include' });
            setUnreachable(false);
            const data = await parseJsonResponse(res);
            setAuthenticated(Boolean(data.authenticated));
        } catch (error) {
            setUnreachable(error instanceof TypeError);
            setAuthenticated(false);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        checkSession();
    }, [checkSession]);

    const login = async (password) => {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ password }),
        });
        const data = await parseJsonResponse(res);
        if (!res.ok) {
            throw new Error(res.status === 401 ? tStatic('admin.errors.wrongPassword') : tStatic('admin.errors.loginFailed'));
        }
        setAuthenticated(true);
        return data;
    };

    const logout = async () => {
        await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'include',
        });
        setAuthenticated(false);
        // Books kept on this device can be listened to without signing in
        await removeAllSavedBooks().catch(() => {});
    };

    return (
        <AuthContext.Provider value={{ authenticated, loading, unreachable, login, logout, checkSession }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
