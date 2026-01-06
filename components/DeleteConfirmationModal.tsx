import React from 'react';
import { Trash2 } from 'lucide-react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface DeleteConfirmationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    itemName?: string;
    description?: string; // Allow custom description text
    isWarning?: boolean; // Optional warning styling
}

const DeleteConfirmationModal: React.FC<DeleteConfirmationModalProps> = ({
    isOpen,
    onClose,
    onConfirm,
    itemName,
    description
}) => {
    useModalScrollLock(isOpen);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 transform transition-all scale-100 opacity-100 border border-gray-100">
                <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 bg-red-50 p-3 rounded-full">
                        <Trash2 className="w-6 h-6 text-red-500" />
                    </div>
                    <div className="flex-grow">
                        <h3 className="text-lg font-bold text-gray-900 mb-2">确认删除?</h3>
                        <p className="text-sm text-gray-500 leading-relaxed mb-4">
                            您确定要删除 <span className="font-medium text-gray-800">{itemName || '此项目'}</span> {description ? '' : '吗？'}
                            {description}
                        </p>
                        <div className="bg-orange-50 border border-orange-100 rounded-lg p-3 text-xs text-orange-700 mb-6 flex items-start gap-2">
                            <span className="font-bold">注意:</span>
                            <span>此操作无法撤销，请谨慎操作。</span>
                        </div>
                    </div>
                </div>
                <div className="flex justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 hover:text-gray-900 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-200"
                    >
                        取消
                    </button>
                    <button
                        onClick={onConfirm}
                        className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 shadow-sm shadow-red-200 transition-all focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-1"
                    >
                        确认删除
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DeleteConfirmationModal;
