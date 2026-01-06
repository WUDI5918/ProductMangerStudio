import React, { memo } from 'react';
import { FileText, Eye, Trash2, Check, Image as ImageIcon, Link } from 'lucide-react';
import { Asset } from '../types';

interface AssetLibraryGridItemProps {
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

const AssetLibraryGridItem = memo(({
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
}: AssetLibraryGridItemProps) => {
    return (
        <div
            id={`asset-${asset.id}`}
            className={`group relative aspect-[3/4] rounded-xl overflow-hidden cursor-pointer transition-all duration-300 flex flex-col bg-white
                ${isHighlighted
                    ? 'ring-4 ring-yellow-400 shadow-[0_0_20px_rgba(250,204,21,0.5)] scale-[1.03]'
                    : isSelected
                        ? 'ring-2 ring-blue-500 shadow-md transform scale-[1.02]'
                        : 'border border-gray-100 hover:shadow-lg hover:-translate-y-1 hover:border-blue-200'
                }`}
            onClick={(e) => { e.stopPropagation(); onClick(e, asset.id); }}
            onContextMenu={(e) => onContextMenu(e, asset.id)}
            onDoubleClick={() => onDoubleClick(asset)}
        >
            {/* Checkbox Overlay */}
            <div
                className={`absolute top-0 left-0 p-4 z-10 transition-opacity duration-200 cursor-pointer ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                onClick={(e) => onToggleSelect(e, asset.id)}
            >
                <div className={`w-5 h-5 rounded border flex items-center justify-center hover:scale-110 transition-transform shadow-sm ${isSelected ? 'bg-blue-500 border-blue-500' : 'bg-white border-gray-300'}`}>
                    {isSelected && <Check size={12} className="text-white" />}
                </div>
            </div>

            {/* Preview Area */}
            <div className="flex-1 bg-gray-50 flex items-center justify-center relative border-b border-gray-50 overflow-hidden">
                {asset.thumbnail ? (
                    <img
                        src={asset.thumbnail}
                        alt={asset.name}
                        className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                    />
                ) : (
                    <div className="transform group-hover:scale-105 transition-transform duration-300 text-gray-300">
                        {asset.format?.match(/png|jpg|jpeg|gif|webp/i) ? (
                            <ImageIcon size={48} className="text-blue-400" strokeWidth={1} />
                        ) : asset.format === 'pdf' ? (
                            <FileText size={48} className="text-red-400" strokeWidth={1} />
                        ) : (
                            <FileText size={48} className="text-gray-400" strokeWidth={1} />
                        )}
                    </div>
                )}
                <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/50 backdrop-blur-sm text-white text-[10px] font-bold rounded uppercase tracking-wider">
                    {asset.format || 'FILE'}
                </span>
                {/* Usage Count Badge - Clickable to show usage details */}
                {usageCount > 0 && (
                    <button
                        className="absolute bottom-2 left-2 flex items-center gap-1 px-1.5 py-0.5 bg-green-500/90 backdrop-blur-sm text-white text-[10px] font-bold rounded-full shadow-sm hover:bg-green-600 hover:scale-105 transition-all cursor-pointer"
                        title={`查看 ${usageCount} 个产品引用`}
                        onClick={(e) => { e.stopPropagation(); onShowUsage?.(asset); }}
                    >
                        <Link size={10} />
                        <span>{usageCount}</span>
                    </button>
                )}
            </div>

            {/* Info Area */}
            <div className="p-3 bg-white h-[72px] flex flex-col justify-between shrink-0">
                <div>
                    <h4 className="font-medium text-gray-800 text-sm truncate leading-snug" title={asset.name}>
                        {asset.name}
                    </h4>
                    <p className="text-[10px] text-gray-400 mt-0.5">{formatSize(asset.size)}</p>
                </div>
                <div className="text-[10px] text-gray-300 text-right font-mono">
                    {new Date(asset.createdAt).toLocaleDateString()}
                </div>
            </div>

            {/* Hover Action Bar */}
            <div className="absolute top-2 right-2 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-2 group-hover:translate-x-0">
                <button
                    className="p-1.5 bg-white/90 backdrop-blur-sm rounded-lg shadow-sm text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition-colors border border-gray-100"
                    onClick={(e) => { e.stopPropagation(); onPreview(asset); }}
                    title="预览"
                >
                    <Eye size={14} />
                </button>
                <button
                    className="p-1.5 bg-white/90 backdrop-blur-sm rounded-lg shadow-sm text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors border border-gray-100"
                    onClick={(e) => { e.stopPropagation(); onDelete(asset.id); }}
                    title="删除"
                >
                    <Trash2 size={14} />
                </button>
            </div>
        </div>
    );
});

AssetLibraryGridItem.displayName = 'AssetLibraryGridItem';

export default AssetLibraryGridItem;
