import React, { createContext, useState, useContext, useMemo, useCallback } from 'react';

type PermissionMode = 'view' | 'edit';

interface PermissionContextType {
  permissionMode: PermissionMode;
  login: (password: string) => boolean;
  logout: () => void;
}

const PermissionContext = createContext<PermissionContextType | undefined>(undefined);

export const PermissionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [permissionMode, setPermissionMode] = useState<PermissionMode>('edit');

  const login = useCallback((password: string): boolean => {
    if (password === 'Admin') {
      setPermissionMode('edit');
      return true;
    }
    return false;
  }, []);

  const logout = useCallback(() => {
    setPermissionMode('view');
  }, []);

  const value = useMemo(() => ({ permissionMode, login, logout }), [permissionMode, login, logout]);

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
};

export const usePermission = () => {
  const context = useContext(PermissionContext);
  if (!context) {
    throw new Error('usePermission must be used within a PermissionProvider');
  }
  return context;
};
