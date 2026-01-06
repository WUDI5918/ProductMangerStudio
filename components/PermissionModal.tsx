import React, { useState } from 'react';
import { usePermission } from '../context/PermissionContext.tsx';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

// Icons
const LockClosedIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);
const LockOpenIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z" />
  </svg>
);

interface PermissionModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PermissionModal: React.FC<PermissionModalProps> = ({ isOpen, onClose }) => {
  const { permissionMode, login, logout } = usePermission();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (login(password)) {
      setError('');
      setPassword('');
      onClose();
    } else {
      setError('密码错误，请重试。');
    }
  };

  const handleLogout = () => {
    logout();
    onClose();
  };

  const handleClose = () => {
    setError('');
    setPassword('');
    onClose();
  }

  useModalScrollLock(isOpen);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center" onClick={handleClose}>
      <div className="bg-white rounded-lg shadow-xl p-8 w-full max-w-sm" onClick={e => e.stopPropagation()}>
        <div className="flex flex-col items-center text-center">
          {permissionMode === 'view' ? (
            <>
              <LockClosedIcon />
              <h2 className="text-xl font-bold text-gray-800 mt-4">当前为查看模式</h2>
              <p className="text-gray-600 mt-2">请输入密码以切换到编辑模式。</p>
              <form onSubmit={handleLogin} className="w-full mt-6">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="请输入密码"
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  aria-label="Password for edit mode"
                />
                {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
                <button
                  type="submit"
                  className="w-full mt-4 bg-orange-500 text-white font-bold py-3 rounded-lg hover:bg-orange-600 transition-colors"
                >
                  解锁编辑模式
                </button>
              </form>
            </>
          ) : (
            <>
              <LockOpenIcon />
              <h2 className="text-xl font-bold text-gray-800 mt-4">当前为编辑模式</h2>
              <p className="text-gray-600 mt-2">您可以添加或删除型号库中的项目。</p>
              <button
                onClick={handleLogout}
                className="w-full mt-6 bg-gray-500 text-white font-bold py-3 rounded-lg hover:bg-gray-600 transition-colors"
              >
                切换到查看模式
              </button>
            </>
          )}
          <button onClick={handleClose} className="mt-4 text-sm text-gray-500 hover:text-gray-700">关闭</button>
        </div>
      </div>
    </div>
  );
};

export default PermissionModal;
