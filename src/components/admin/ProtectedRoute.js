import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../utils/AuthContext';
import { useContent } from '../../utils/ContentContext';

const ProtectedRoute = ({ children }) => {
    const { authenticated, loading } = useAuth();
    const { t } = useContent();
    const location = useLocation();

    if (loading) {
        return (
            <div className="admin-page admin-loading">
                <p role="status">{t('admin.login.checkingSession')}</p>
            </div>
        );
    }

    if (!authenticated) {
        return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
    }

    return children;
};

export default ProtectedRoute;
