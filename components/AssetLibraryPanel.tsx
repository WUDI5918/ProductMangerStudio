import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    Folder, FolderOpen, FileText, Grid, List as ListIcon,
    Search, Plus, MoreVertical, ChevronRight, ChevronDown,
    Trash2, Edit2, Check, X, Upload, Download, Move
} from 'lucide-react';
import * as assetService from '../services/assetService';
import { Asset, AssetFolder, AssetCategory } from '../types';
import { useToast } from '../context/ToastContext';

// Helper to format file size
const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Helper to format date
const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString() + ' ' + new Date(timestamp).toLocaleTimeString();
};

const CATEGORIES: { value: AssetCategory; label: string }[] = [
    { value: 'manual', label: '产品手册' },
    { value: 'guide', label: '指导手册' },
    { value: '2d', label: '2D图纸' },
    { value: '3d', label: '3D图纸' },
    { value: 'bom', label: '产品BOM' },
    { value: 'attachment', label: '其他附件' },
];

interface AssetLibraryPanelProps {
    onClose?: () => void;
    pickerMode?: boolean;
    onAssetSelect?: (asset: Asset) => void;
}

export default function AssetLibraryPanel({ onClose, pickerMode = false, onAssetSelect }: AssetLibraryPanelProps) {
    const { addToast } = useToast();

    // State
    const [folders, setFolders] = useState<AssetFolder[]>([]);
    const [assets, setAssets] = useState<Asset[]>([]);
    const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);

    // Create/Edit Folder State
    const [isCreatingFolder, setIsCreatingFolder] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [editingFolderId, setEditingFolderId] = useState<string | null>(null);

    // Initial Load
    useEffect(() => {
        loadFolders();
    }, []);

    // Load assets when folder changes
    useEffect(() => {
        loadAssets();
    }, [currentFolderId, searchQuery]);

    const loadFolders = async () => {
        try {
            const allFolders = await assetService.getAllFolders();
            setFolders(allFolders);
        } catch (error) {
            console.error('Failed to load folders:', error);
            addToast('加载文件夹失败', 'error');
        }
    };

    const loadAssets = async () => {
        setIsLoading(true);
        try {
            let result: Asset[];
            if (searchQuery) {
                result = await assetService.searchAssets(searchQuery);
            } else {
                result = await assetService.getAssetsByFolder(currentFolderId);
            }
            setAssets(result);
        } catch (error) {
            console.error('Failed to load assets:', error);
            addToast('加载资产失败', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    // Folder Operations
    const handleCreateFolder = async () => {
        if (!newFolderName.trim()) return;
        try {
            await assetService.createFolder(newFolderName, currentFolderId);
            setNewFolderName('');
            setIsCreatingFolder(false);
            loadFolders();
            addToast('文件夹创建成功', 'success');
        } catch (error) {
            console.error('Failed to create folder:', error);
            addToast('创建文件夹失败', 'error');
        }
    };

    const handleDeleteFolder = async (folderId: string) => {
        if (!window.confirm('确定要删除此文件夹吗？其中的文件将被移动到上级目录。')) return;
        try {
            await assetService.deleteFolder(folderId, false); // false = move contents to parent
            if (currentFolderId === folderId) setCurrentFolderId(null);
            loadFolders();
            loadAssets(); // Assets might have moved
            addToast('文件夹已删除', 'success');
        } catch (error) {
            console.error('Failed to delete folder:', error);
            addToast('删除失败', 'error');
        }
    };

    // Asset Operations
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        try {
            // Determine category from extension explicitly or default to attachment
            // Ideally we prompt user, but for quick upload we guess or use default
            // Here assuming a simple logic or default
            let category: AssetCategory = 'attachment';
            const ext = file.name.split('.').pop()?.toLowerCase();
            if (['pdf'].includes(ext || '')) category = 'manual';
            if (['dwg', 'dxf'].includes(ext || '')) category = '2d';
            if (['step', 'stp', 'igs'].includes(ext || '')) category = '3d';
            if (['xlsx', 'xls', 'csv'].includes(ext || '')) category = 'bom';

            await assetService.uploadAsset(file, currentFolderId, category);
            loadAssets();
            addToast('文件上传成功', 'success');
        } catch (error) {
            console.error('Failed to upload file:', error);
            addToast('上传失败', 'error');
        }
    };

    const handleDeleteAsset = async (assetId: string) => {
        if (!window.confirm('确定要删除此文件吗？此操作不可恢复。')) return;
        try {
            await assetService.deleteAsset(assetId);
            loadAssets();
            addToast('文件已删除', 'success');
        } catch (error) {
            console.error('Failed to delete asset:', error);
            addToast('删除失败', 'error');
        }
    };

    // Navigation and Breadcrumb
    const getBreadcrumbs = () => {
        const crumbs = [];
        let curr = currentFolderId;
        while (curr) {
            const f = folders.find(fo => fo.id === curr);
            if (f) {
                crumbs.unshift(f);
                curr = f.parentId;
            } else {
                break;
            }
        }
        return crumbs;
    };

    // Render Folder Tree Item (Simple Recursive) - Optimized for depth 1 for now or simple
    // For simplicity efficiently, we can filter folders by parentId
    const renderFolderTree = (parentId: string | null = null, depth = 0) => {
        const childFolders = folders.filter(f => f.parentId === parentId);

        return (
            <div className="pl-2">
                {parentId === null && (
                    <div
                        className={`flex items-center gap-2 p-2 rounded cursor-pointer ${currentFolderId === null ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-100 text-gray-700'}`}
                        onClick={() => setCurrentFolderId(null)}
                    >
                        <FolderOpen size={18} />
                        <span className="text-sm font-medium">根目录</span>
                    </div>
                )}

                {childFolders.map(folder => (
                    <div key={folder.id}>
                        <div
                            className={`flex items-center gap-2 p-2 rounded cursor-pointer group ${currentFolderId === folder.id ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-100 text-gray-700'}`}
                            style={{ marginLeft: `${depth * 12}px` }}
                            onClick={() => setCurrentFolderId(folder.id)}
                        >
                            <Folder size={16} className={currentFolderId === folder.id ? "text-blue-500" : "text-gray-400"} />
                            <span className="text-sm truncate flex-1">{folder.name}</span>

                            <div className="hidden group-hover:flex items-center gap-1">
                                <button
                                    className="p-1 hover:bg-gray-200 rounded text-gray-400 hover:text-red-500"
                                    onClick={(e) => { e.stopPropagation(); handleDeleteFolder(folder.id); }}
                                    title="删除文件夹"
                                >
                                    <Trash2 size={12} />
                                </button>
                            </div>
                        </div>
                        {renderFolderTree(folder.id, depth + 1)}
                    </div>
                ))}
            </div>
        );
    };

    return (
        <div className={`flex flex-col h-full bg-white ${pickerMode ? 'fixed inset-0 z-50 m-12 rounded-xl shadow-2xl border border-gray-200 overflow-hidden' : ''}`}>

            {/* Header */}
            <div className="h-16 border-b border-gray-200 px-6 flex items-center justify-between bg-white shrink-0">
                <div className="flex items-center gap-4">
                    <h2 className="text-xl font-bold text-gray-800">资产库</h2>

                    {/* Breadcrumbs */}
                    <div className="flex items-center gap-1 text-sm text-gray-500 ml-4 bg-gray-50 px-3 py-1.5 rounded-full">
                        <span
                            className="hover:text-blue-600 cursor-pointer"
                            onClick={() => setCurrentFolderId(null)}
                        >
                            根目录
                        </span>
                        {getBreadcrumbs().map(folder => (
                            <React.Fragment key={folder.id}>
                                <ChevronRight size={14} className="text-gray-400" />
                                <span
                                    className="hover:text-blue-600 cursor-pointer font-medium"
                                    onClick={() => setCurrentFolderId(folder.id)}
                                >
                                    {folder.name}
                                </span>
                            </React.Fragment>
                        ))}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {/* Search */}
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                        <input
                            type="text"
                            placeholder="搜索资产..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm w-64 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                        />
                    </div>

                    {/* View Toggle */}
                    <div className="flex bg-gray-100 p-1 rounded-lg">
                        <button
                            className={`p-1.5 rounded ${viewMode === 'grid' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                            onClick={() => setViewMode('grid')}
                        >
                            <Grid size={16} />
                        </button>
                        <button
                            className={`p-1.5 rounded ${viewMode === 'list' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                            onClick={() => setViewMode('list')}
                        >
                            <ListIcon size={16} />
                        </button>
                    </div>

                    {onClose && (
                        <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
                            <X size={20} />
                        </button>
                    )}
                </div>
            </div>

            <div className="flex flex-1 overflow-hidden">
                {/* Sidebar - Folder Tree */}
                <div className="w-64 border-r border-gray-200 bg-gray-50 p-4 flex flex-col overflow-y-auto shrink-0">
                    <div className="mb-4">
                        <button
                            onClick={() => setIsCreatingFolder(true)}
                            className="w-full flex items-center justify-center gap-2 bg-white border border-gray-200 hover:border-blue-300 hover:text-blue-600 text-gray-600 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm"
                        >
                            <Plus size={16} />
                            新建文件夹
                        </button>
                    </div>

                    {isCreatingFolder && (
                        <div className="mb-2 p-2 bg-white rounded border border-blue-200 shadow-sm">
                            <input
                                autoFocus
                                type="text"
                                value={newFolderName}
                                onChange={e => setNewFolderName(e.target.value)}
                                placeholder="文件夹名称"
                                className="w-full text-sm border-b border-gray-200 focus:border-blue-500 focus:outline-none pb-1 mb-2"
                                onKeyDown={e => e.key === 'Enter' && handleCreateFolder()}
                            />
                            <div className="flex justify-end gap-2">
                                <button onClick={() => setIsCreatingFolder(false)} className="text-gray-400 hover:text-gray-600"><X size={14} /></button>
                                <button onClick={handleCreateFolder} className="text-blue-500 hover:text-blue-600"><Check size={14} /></button>
                            </div>
                        </div>
                    )}

                    <div className="flex-1">
                        {renderFolderTree()}
                    </div>
                </div>

                {/* Main Content - Assets */}
                <div className="flex-1 bg-white p-6 overflow-y-auto">
                    {/* Toolbar */}
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-bold text-gray-800">
                            {searchQuery ? '搜索结果' : (folders.find(f => f.id === currentFolderId)?.name || '根目录')}
                            <span className="ml-2 text-sm font-normal text-gray-400">{assets.length} 个项目</span>
                        </h3>

                        <label className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg cursor-pointer transition-colors shadow-sm font-medium">
                            <Upload size={18} />
                            <span>上传文件</span>
                            <input type="file" className="hidden" onChange={handleFileUpload} />
                        </label>
                    </div>

                    {/* Assets Grid/List */}
                    {assets.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 text-gray-400 border-2 border-dashed border-gray-100 rounded-xl bg-gray-50/50">
                            <FileText size={48} className="mb-4 text-gray-300" />
                            <p className="text-lg font-medium text-gray-500">此文件夹为空</p>
                            <p className="text-sm">点击右上角"上传文件"添加资产</p>
                        </div>
                    ) : (
                        <>
                            {viewMode === 'grid' ? (
                                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                    {assets.map(asset => (
                                        <div
                                            key={asset.id}
                                            className={`group relative border rounded-xl overflow-hidden hover:shadow-md transition-all cursor-pointer bg-white flex flex-col ${selectedAssetId === asset.id ? 'border-blue-500 ring-2 ring-blue-500/10' : 'border-gray-200'}`}
                                            onClick={() => {
                                                setSelectedAssetId(asset.id);
                                                if (onAssetSelect) onAssetSelect(asset);
                                            }}
                                        >
                                            {/* Preview/Icon Area */}
                                            <div className="h-32 bg-gray-50 flex items-center justify-center relative border-b border-gray-100">
                                                {asset.category === '2d' || asset.category === 'manual' || asset.category === 'attachment' ? (
                                                    <div className="text-gray-400">
                                                        <FileText size={40} strokeWidth={1.5} />
                                                        <span className="absolute bottom-2 right-2 text-xs font-bold text-gray-400 uppercase">{asset.format}</span>
                                                    </div>
                                                ) : (
                                                    // Placeholder for images/thumbnails if available later
                                                    <FileText size={40} className="text-gray-400" strokeWidth={1.5} />
                                                )}

                                                {/* Category Badge */}
                                                <div className="absolute top-2 left-2">
                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium border
                                                        ${asset.category === 'manual' ? 'bg-orange-50 text-orange-600 border-orange-100' : ''}
                                                        ${asset.category === '2d' ? 'bg-blue-50 text-blue-600 border-blue-100' : ''}
                                                        ${asset.category === '3d' ? 'bg-purple-50 text-purple-600 border-purple-100' : ''}
                                                        ${asset.category === 'bom' ? 'bg-green-50 text-green-600 border-green-100' : ''}
                                                        ${asset.category === 'guide' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : ''}
                                                        ${asset.category === 'attachment' ? 'bg-gray-100 text-gray-600 border-gray-200' : ''}
                                                     `}>
                                                        {CATEGORIES.find(c => c.value === asset.category)?.label || asset.category}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Info Area */}
                                            <div className="p-3 flex-1 flex flex-col justify-between">
                                                <div>
                                                    <h4 className="font-medium text-gray-800 text-sm truncate mb-1" title={asset.name}>{asset.name}</h4>
                                                    <p className="text-xs text-gray-400">{formatSize(asset.size)}</p>
                                                </div>
                                                <div className="mt-2 text-[10px] text-gray-400 text-right">
                                                    {new Date(asset.createdAt).toLocaleDateString()}
                                                </div>
                                            </div>

                                            {/* Actions Overlay */}
                                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                                <button
                                                    className="p-1.5 bg-white rounded shadow text-gray-500 hover:text-red-500 hover:bg-red-50"
                                                    onClick={(e) => { e.stopPropagation(); handleDeleteAsset(asset.id); }}
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="border border-gray-200 rounded-lg overflow-hidden">
                                    <table className="w-full text-sm text-left">
                                        <thead className="bg-gray-50 text-gray-500 font-medium border-b border-gray-200">
                                            <tr>
                                                <th className="px-4 py-3">名称</th>
                                                <th className="px-4 py-3">类型</th>
                                                <th className="px-4 py-3">大小</th>
                                                <th className="px-4 py-3">上传时间</th>
                                                <th className="px-4 py-3 text-right">操作</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {assets.map(asset => (
                                                <tr
                                                    key={asset.id}
                                                    className={`hover:bg-gray-50 group cursor-pointer ${selectedAssetId === asset.id ? 'bg-blue-50/50' : ''}`}
                                                    onClick={() => {
                                                        setSelectedAssetId(asset.id);
                                                        if (onAssetSelect) onAssetSelect(asset);
                                                    }}
                                                >
                                                    <td className="px-4 py-3 font-medium text-gray-800 flex items-center gap-2">
                                                        <FileText size={16} className="text-gray-400" />
                                                        {asset.name}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span className={`text-xs px-2 py-0.5 rounded-full border
                                                            ${asset.category === 'manual' ? 'bg-orange-50 text-orange-600 border-orange-100' : ''}
                                                            ${asset.category === '2d' ? 'bg-blue-50 text-blue-600 border-blue-100' : ''}
                                                            ${asset.category === '3d' ? 'bg-purple-50 text-purple-600 border-purple-100' : ''}
                                                            ${asset.category === 'bom' ? 'bg-green-50 text-green-600 border-green-100' : ''}
                                                            ${asset.category === 'guide' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : ''}
                                                            ${asset.category === 'attachment' ? 'bg-gray-100 text-gray-600 border-gray-200' : ''}
                                                        `}>
                                                            {CATEGORIES.find(c => c.value === asset.category)?.label || asset.category}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">{formatSize(asset.size)}</td>
                                                    <td className="px-4 py-3 text-gray-500 text-xs">{formatDate(asset.createdAt)}</td>
                                                    <td className="px-4 py-3 text-right">
                                                        <button
                                                            className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                                                            onClick={(e) => { e.stopPropagation(); handleDeleteAsset(asset.id); }}
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
