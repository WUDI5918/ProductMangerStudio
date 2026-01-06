import React, { useState, useEffect } from 'react';
import { Check, X, Folder } from 'lucide-react';
import { TAB_ICON_OPTIONS, TabIconMap } from './IconRegistry';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface EditCustomTabModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (newName: string, newIcon: string) => void;
    initialName: string;
    initialIcon: string;
}

const EditCustomTabModal: React.FC<EditCustomTabModalProps> = ({
    isOpen,
    onClose,
    onSave,
    initialName,
    initialIcon
}) => {
    const [name, setName] = useState(initialName);
    const [icon, setIcon] = useState(initialIcon);
    const [showIconPicker, setShowIconPicker] = useState(false);

    useModalScrollLock(isOpen);

    useEffect(() => {
        if (isOpen) {
            setName(initialName);
            setIcon(initialIcon || 'Folder');
            setShowIconPicker(false);
        }
    }, [isOpen, initialName, initialIcon]);

    const handleSave = () => {
        if (name.trim()) {
            onSave(name.trim(), icon);
        }
    };

    if (!isOpen) return null;

    const CurrentIcon = TabIconMap[icon] || Folder;

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 transform transition-all scale-100 opacity-100 border border-gray-100">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-gray-900">编辑标签 / Edit Tag</h3>
                    <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Tag Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none"
                            autoFocus
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Icon</label>
                        <div className="relative">
                            <button
                                onClick={() => setShowIconPicker(!showIconPicker)}
                                className="w-full h-12 flex items-center justify-between px-4 bg-gray-50 border border-gray-200 rounded-xl hover:bg-white transition-colors"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600">
                                        <CurrentIcon size={18} />
                                    </div>
                                    <span className="text-sm font-medium text-gray-700">
                                        {TAB_ICON_OPTIONS.find(opt => opt.id === icon)?.label || 'Select Icon'}
                                    </span>
                                </div>
                                <div className="text-gray-400 text-xs">Change</div>
                            </button>

                            {showIconPicker && (
                                <div className="absolute top-full left-0 right-0 mt-2 p-3 bg-white rounded-xl shadow-xl border border-gray-100 grid grid-cols-5 gap-2 z-50 animate-in fade-in zoom-in-95 max-h-60 overflow-y-auto custom-scrollbar">
                                    {TAB_ICON_OPTIONS.map(opt => {
                                        const IconComp = opt.icon;
                                        return (
                                            <button
                                                key={opt.id}
                                                onClick={() => {
                                                    setIcon(opt.id);
                                                    setShowIconPicker(false);
                                                }}
                                                className={`p-2 rounded-lg flex flex-col items-center gap-1 transition-colors ${icon === opt.id ? 'bg-blue-50 text-blue-600 ring-1 ring-blue-200' : 'hover:bg-gray-50 text-gray-600'}`}
                                                title={opt.label}
                                            >
                                                <IconComp size={18} />
                                                <span className="text-[10px] font-medium">{opt.label}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                            {showIconPicker && (
                                <div className="fixed inset-0 z-40" onClick={() => setShowIconPicker(false)} />
                            )}
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-3 mt-6">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        className="px-4 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 shadow-sm shadow-blue-200 transition-all flex items-center gap-2"
                    >
                        <Check size={16} /> Save Changes
                    </button>
                </div>
            </div>
        </div>
    );
};

export default EditCustomTabModal;
