import React, { memo } from 'react';
import { FileText, Eye, Trash2, Check, Image as ImageIcon, Link } from 'lucide-react';
import { Asset } from '../types';

interface AssetLibraryListItemProps {
    asset: Asset;
    isSelected: boolean;
    usageCount?: number;
    isHighlighted?: boolean;
    onToggleSelect: (e: React.MouseEvent, id: string) => void;
    onClick: (e: React.MouseEvent, id: string) => void;
    onContextMenu: (e: React.MouseEvent, id: string) => void;
    onDoubleClick: (asset: Asset) => void;
    onPreview: (asset: Asset) => void;
    onDelete: (id: string) => void;
    onShowUsage?: (asset: Asset) => void;
}

const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString() + ' ' + new Date(timestamp).toLocaleTimeString();
};

const AssetLibraryListItem = memo(({
    asset,
    isSelected,
    usageCount = 0,
    isHighlighted = false,
    onToggleSelect,
    onClick,
    onContextMenu,
    onDoubleClick,
    onPreview,
    onDelete,
    onShowUsage
}: AssetLibraryListItemProps) => {
    return (
        <tr
            id={`asset-${asset.id}`}
            className={`group cursor-pointer transition-colors ${isHighlighted
                ? 'bg-yellow-50 shadow-[inset_0_0_0_2px_rgba(250,204,21,0.6)]'
                : isSelected
                    ? 'bg-blue-50/60'
                    : 'hover:bg-gray-50'
                }`}
            onClick={(e) => { e.stopPropagation(); onClick(e, asset.id); }}
            onContextMenu={(e) => onContextMenu(e, asset.id)}
            onDoubleClick={() => onDoubleClick(asset)}
        >
            <td
                className="px-5 py-3 text-center cursor-pointer"
                onClick={(e) => { e.stopPropagation(); onToggleSelect(e, asset.id); }}
            >
                <div
                    className={`w-4 h-4 rounded border flex items-center justify-center transition-all mx-auto hover:border-blue-400 ${isSelected ? 'bg-blue-500 border-blue-500' : 'border-gray-300 bg-white group-hover:border-blue-300'}`}
                >
                    {isSelected && <Check size={10} className="text-white" />}
                </div>
            </td>
            <td className="px-5 py-3 font-medium text-gray-800">
                <div className="flex items-center gap-3">
                    {asset.thumbnail ? (
                        <img
                            src={asset.thumbnail}
                            alt=""
                            className="w-10 h-10 rounded-lg object-cover border border-gray-100 shrink-0"
                            loading="lazy"
                        />
                    ) : (
                        <div className={`p-2 rounded-lg shrink-0 ${asset.format === 'pdf' ? 'bg-red-50 text-red-500' :
                            asset.format?.match(/png|jpg|jpeg|gif|webp/i) ? 'bg-blue-50 text-blue-500' :
                                'bg-gray-100 text-gray-500'
                            }`}>
                            {asset.format?.match(/png|jpg|jpeg|gif|webp/i) ? <ImageIcon size={18} /> : <FileText size={18} />}
                        </div>
                    )}
                    <span className="truncate max-w-[200px] md:max-w-md">{asset.name}</span>
                    {/* Usage Count Badge - Clickable */}
                    {usageCount > 0 && (
                        <button
                            className="flex items-center gap-1 px-1.5 py-0.5 bg-green-100 text-green-700 text-[10px] font-bold rounded-full shrink-0 hover:bg-green-200 transition-colors cursor-pointer"
                            title={`查看 ${usageCount} 个产品引用`}
                            onClick={(e) => { e.stopPropagation(); onShowUsage?.(asset); }}
                        >
                            <Link size={10} />
                            <span>{usageCount}</span>
                        </button>
                    )}
                </div>
            </td>
            <td className="px-5 py-3">
                <span className="text-[10px] px-2 py-0.5 rounded-full border border-gray-100 bg-gray-50 text-gray-500 uppercase font-bold tracking-wide">
                    {asset.format || 'UNKNOWN'}
                </span>
            </td>
            <td className="px-5 py-3 text-gray-500 font-mono text-xs">{formatSize(asset.size)}</td>
            <td className="px-5 py-3 text-gray-500 text-xs tabular-nums">{formatDate(asset.createdAt)}</td>
            <td className="px-5 py-3 text-right">
                <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                        className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-all"
                        onClick={(e) => { e.stopPropagation(); onPreview(asset); }}
                        title="预览"
                    >
                        <Eye size={16} />
                    </button>
                    <button
                        className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-all"
                        onClick={(e) => { e.stopPropagation(); onDelete(asset.id); }}
                        title="删除"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
            </td>
        </tr>
    );
});

AssetLibraryListItem.displayName = 'AssetLibraryListItem';

export default AssetLibraryListItem;
