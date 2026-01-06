import React, { memo } from 'react';
import { Folder, Edit2, Trash2 } from 'lucide-react';
import { AssetFolder } from '../types';

interface AssetLibraryFolderItemProps {
    folder: AssetFolder;
    depth: number;
    isActive: boolean;
    isEditing: boolean;
    editingName: string;
    onSelect: (id: string) => void;
    onStartRename: (e: React.MouseEvent, folder: AssetFolder) => void;
    onDelete: (e: React.MouseEvent, id: string) => void;
    onFinishRename: (id: string) => void;
    onCancelRename: () => void;
    onRenameChange: (val: string) => void;
    children?: React.ReactNode;
}

const AssetLibraryFolderItem = memo(({
    folder,
    depth,
    isActive,
    isEditing,
    editingName,
    onSelect,
    onStartRename,
    onDelete,
    onFinishRename,
    onCancelRename,
    onRenameChange,
    children
}: AssetLibraryFolderItemProps) => {
    return (
        <div key={folder.id}>
            <div
                className={`group flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer transition-all duration-200 ${isActive
                    ? 'bg-blue-50 text-blue-700 font-medium'
                    : 'hover:bg-gray-100 text-gray-600 hover:text-gray-900'
                    }`}
                style={{ paddingLeft: `${depth * 16 + 12}px` }}
                onClick={() => onSelect(folder.id)}
            >
                <Folder
                    size={18}
                    className={`shrink-0 transition-colors ${isActive ? "text-blue-500 fill-blue-500/20" : "text-gray-400 group-hover:text-gray-500"}`}
                />

                {isEditing ? (
                    <input
                        autoFocus
                        type="text"
                        value={editingName}
                        onChange={e => onRenameChange(e.target.value)}
                        onClick={e => e.stopPropagation()}
                        onKeyDown={e => {
                            if (e.key === 'Enter') onFinishRename(folder.id);
                            if (e.key === 'Escape') onCancelRename();
                        }}
                        onBlur={() => onFinishRename(folder.id)}
                        className="flex-1 min-w-0 text-sm bg-white border border-blue-500 rounded px-1.5 py-0.5 focus:outline-none shadow-sm"
                    />
                ) : (
                    <span className="text-sm truncate flex-1 leading-none pt-0.5">{folder.name}</span>
                )}

                <div className="hidden group-hover:flex items-center ml-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    {!isEditing && (
                        <>
                            <button
                                className="p-1 hover:bg-white rounded-md text-gray-400 hover:text-blue-600 transition-colors shadow-none hover:shadow-sm"
                                onClick={(e) => onStartRename(e, folder)}
                                title="重命名"
                            >
                                <Edit2 size={13} />
                            </button>
                            <button
                                className="p-1 hover:bg-white rounded-md text-gray-400 hover:text-red-600 transition-colors shadow-none hover:shadow-sm ml-0.5"
                                onClick={(e) => onDelete(e, folder.id)}
                                title="删除文件夹"
                            >
                                <Trash2 size={13} />
                            </button>
                        </>
                    )}
                </div>
            </div>
            {children}
        </div>
    );
});

AssetLibraryFolderItem.displayName = 'AssetLibraryFolderItem';
export default AssetLibraryFolderItem;
