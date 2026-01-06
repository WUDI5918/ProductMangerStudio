import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
    Folder, FileText, Grid, List as ListIcon,
    Search, Plus, ChevronRight,
    Trash2, Edit2, Check, X, Upload, FolderPlus, Loader2, Eye, Download,
    Clock, Star, Image as ImageIcon, Box, HardDrive, Filter,
    ArrowUpDown, ArrowUp, ArrowDown, ChevronDown, Link2
} from 'lucide-react';
import * as assetService from '../services/assetService';
import { Asset, AssetFolder } from '../types';
import { useToast } from '../context/ToastContext';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import AssetLibraryGridItem from './AssetLibraryGridItem';
import AssetLibraryListItem from './AssetLibraryListItem';
import AssetLibraryFolderItem from './AssetLibraryFolderItem';
import ProductPickerModal from './ProductPickerModal';
import AssetUsageModal from './AssetUsageModal';
import { useNavigation } from '../context/NavigationContext';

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

interface AssetLibraryPanelProps {
    onClose?: () => void;
    pickerMode?: boolean;
    onAssetSelect?: (asset: Asset) => void;
}

export default function AssetLibraryPanel({ onClose, pickerMode = false, onAssetSelect }: AssetLibraryPanelProps) {
    const { addToast } = useToast();
    const { highlightAssetId, clearHighlight } = useNavigation();

    // Highlighted asset state (for visual animation)
    const [highlightedAssetId, setHighlightedAssetId] = useState<string | null>(null);

    // State
    const [folders, setFolders] = useState<AssetFolder[]>([]);
    const [assets, setAssets] = useState<Asset[]>([]);
    const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [searchQuery, setSearchQuery] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    // Ref to track if we're doing a silent load (e.g., during navigation highlight)
    const silentLoadingRef = useRef(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    // Ref for event handlers to avoid dependency cycles/re-renders
    const selectedIdsRef = useRef(selectedIds);
    useEffect(() => { selectedIdsRef.current = selectedIds; }, [selectedIds]);

    // Debounced Search State
    const [debouncedSearchQuery, setDebouncedSearchQuery] = useState(searchQuery);

    // Debounce Effect
    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedSearchQuery(searchQuery);
        }, 300);
        return () => clearTimeout(handler);
    }, [searchQuery]);
    const [isDragging, setIsDragging] = useState(false);
    const [contextMenu, setContextMenu] = useState<{ x: number, y: number, id: string | null } | null>(null);

    // Create/Edit Folder State
    const [isCreatingFolder, setIsCreatingFolder] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [editingFolderId, setEditingFolderId] = useState<string | null>(null);
    const [editingFolderName, setEditingFolderName] = useState('');

    // Delete folder confirmation state
    const [deleteFolderConfirm, setDeleteFolderConfirm] = useState<{ folderId: string; folderName: string } | null>(null);

    // Preview state
    const [previewAsset, setPreviewAsset] = useState<Asset | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    // Sidebar Active Section State: 'all' | 'recent' | 'favorites' | 'images' | 'documents' | 'trash'
    const [activeSection, setActiveSection] = useState<'all' | 'recent' | 'images' | 'documents' | 'trash'>('all');

    // Sorting State
    type SortField = 'name' | 'createdAt' | 'size' | 'format';
    type SortDirection = 'asc' | 'desc';
    const [sortField, setSortField] = useState<SortField>('createdAt');
    const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
    const [showSortDropdown, setShowSortDropdown] = useState(false);
    const sortDropdownRef = useRef<HTMLDivElement>(null);


    // Folder input ref for directory upload
    const folderInputRef = useRef<HTMLInputElement>(null);

    // Delete asset confirmation state
    const [deleteAssetConfirm, setDeleteAssetConfirm] = useState<{ id: string; name: string; isBatch: boolean } | null>(null);

    // Asset Usage Counts (for display badges)
    const [assetUsageCounts, setAssetUsageCounts] = useState<Map<string, number>>(new Map());

    // Product Picker Modal State (for linking assets to products)
    const [showProductPicker, setShowProductPicker] = useState(false);
    const [linkingAssetIds, setLinkingAssetIds] = useState<string[]>([]);

    // Asset Usage Modal State
    const [usageModalAsset, setUsageModalAsset] = useState<Asset | null>(null);

    // Initial Load
    useEffect(() => {
        loadFolders();
    }, []);

    // Load assets when folder changes
    useEffect(() => {
        loadAssets();
    }, [currentFolderId, debouncedSearchQuery, activeSection]);

    // Handle navigation highlight (from Data Center "View in Asset Library")
    useEffect(() => {
        if (highlightAssetId) {
            // Clear the navigation context immediately to prevent re-triggering
            clearHighlight();

            // Find the asset and navigate to its folder
            assetService.getAsset(highlightAssetId).then(async asset => {
                if (asset) {
                    // Enable silent loading to prevent flash
                    silentLoadingRef.current = true;
                    const needsFolderChange = currentFolderId !== asset.folderId;
                    const needsSectionChange = activeSection !== 'all';
                    const needsSearchClear = searchQuery !== '';

                    // Only update states that need changing
                    if (needsFolderChange) setCurrentFolderId(asset.folderId);
                    if (needsSectionChange) setActiveSection('all');
                    if (needsSearchClear) setSearchQuery('');

                    // Wait for assets to load before highlighting
                    // Use a longer delay to ensure the DOM is fully rendered
                    setTimeout(() => {
                        // Reset silent loading flag
                        silentLoadingRef.current = false;

                        setHighlightedAssetId(highlightAssetId);
                        const element = document.getElementById(`asset-${highlightAssetId}`);
                        if (element) {
                            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                        // Clear highlight after animation
                        setTimeout(() => {
                            setHighlightedAssetId(null);
                        }, 3000);
                    }, 500);
                }
            });
        }
    }, [highlightAssetId]);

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
        // Only show loading indicator if not in silent mode
        if (!silentLoadingRef.current) {
            setIsLoading(true);
        }
        try {
            let result: Asset[] = [];

            if (activeSection === 'all') {
                if (debouncedSearchQuery) {
                    const allResults = await assetService.searchAssets(debouncedSearchQuery);
                    if (currentFolderId !== null) {
                        const getFolderAndChildren = (folderId: string): string[] => {
                            const children = folders.filter(f => f.parentId === folderId);
                            return [folderId, ...children.flatMap(c => getFolderAndChildren(c.id))];
                        };
                        const validFolderIds = new Set(getFolderAndChildren(currentFolderId));
                        result = allResults.filter(a => a.folderId !== null && validFolderIds.has(a.folderId));
                    } else {
                        result = allResults;
                    }
                } else if (currentFolderId === null) {
                    result = await assetService.getAllAssets();
                } else {
                    result = await assetService.getAssetsByFolder(currentFolderId);
                }
            } else if (activeSection === 'recent') {
                const allAssets = await assetService.getAllAssets();
                result = allAssets.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 50);
            } else if (activeSection === 'images') {
                const allAssets = await assetService.getAllAssets();
                result = allAssets.filter(a => a.format?.match(/png|jpg|jpeg|gif|webp/i));
            } else if (activeSection === 'documents') {
                const allAssets = await assetService.getAllAssets();
                result = allAssets.filter(a => a.format?.match(/pdf|doc|docx|txt|xls|xlsx|ppt|pptx/i));
            } else if (activeSection === 'trash') {
                result = [];
            }

            setAssets(result);
        } catch (error) {
            console.error('Failed to load assets:', error);
            addToast('加载资源失败', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    // Load Asset Usage Counts (separate from assets for performance)
    const loadUsageCounts = useCallback(async () => {
        try {
            const counts = await assetService.getAllAssetUsageCounts();
            setAssetUsageCounts(counts);
        } catch (error) {
            console.error('Failed to load usage counts:', error);
        }
    }, []);

    // Load usage counts on mount and when assets change
    useEffect(() => {
        loadUsageCounts();
    }, [assets, loadUsageCounts]);

    // Handle showing usage modal
    const handleShowUsage = useCallback((asset: Asset) => {
        setUsageModalAsset(asset);
    }, []);

    // Handle linking assets to a product
    const handleLinkToProduct = useCallback(async (productId: string, productName: string, category: string = 'attachment') => {
        if (linkingAssetIds.length === 0) return;

        try {
            for (const assetId of linkingAssetIds) {
                await assetService.linkAssetToProduct(productId, assetId, category as any);
            }
            // Get category label for toast message
            const categoryLabels: Record<string, string> = {
                'manual': '产品手册',
                'guide': '指导手册',
                '2d': '2D图纸',
                '3d': '3D图纸',
                'bom': '产品BOM',
                'attachment': '其他附件'
            };
            const categoryLabel = categoryLabels[category] || '其他附件';
            addToast(`已将 ${linkingAssetIds.length} 个资产关联到 "${productName}" 的 ${categoryLabel}`, 'success');
            setShowProductPicker(false);
            setLinkingAssetIds([]);
            setSelectedIds(new Set());
            loadUsageCounts(); // Refresh counts
        } catch (error) {
            console.error('Failed to link assets:', error);
            addToast('关联失败', 'error');
        }
    }, [linkingAssetIds, addToast, loadUsageCounts]);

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

    // Show delete confirmation modal
    const handleDeleteFolder = (folderId: string) => {
        const folder = folders.find(f => f.id === folderId);
        if (folder) {
            setDeleteFolderConfirm({ folderId, folderName: folder.name });
            handleCloseContextMenu();
        }
    };

    // Execute folder deletion with user's choice
    const executeDeleteFolder = async (deleteContents: boolean) => {
        if (!deleteFolderConfirm) return;

        const { folderId } = deleteFolderConfirm;
        try {
            await assetService.deleteFolder(folderId, deleteContents);
            if (currentFolderId === folderId) setCurrentFolderId(null);
            loadFolders();
            loadAssets();
            addToast(
                deleteContents ? '文件夹及其内容已删除' : '文件夹已删除，内容已移至上级',
                'success'
            );
        } catch (error) {
            console.error('Failed to delete folder:', error);
            addToast('删除失败', 'error');
        } finally {
            setDeleteFolderConfirm(null);
        }
    };

    const handleRenameFolder = useCallback(async (folderId: string) => {
        if (!editingFolderName.trim()) {
            setEditingFolderId(null);
            return;
        }
        try {
            await assetService.renameFolder(folderId, editingFolderName);
            setEditingFolderId(null);
            setEditingFolderName('');
            loadFolders();
            addToast('文件夹已重命名', 'success');
        } catch (error) {
            console.error('Failed to rename folder:', error);
            addToast('重命名失败', 'error');
        }
    }, [editingFolderName, addToast]);

    // Folder Item Handlers
    const handleFolderSelect = useCallback((id: string) => {
        setCurrentFolderId(id);
    }, []);

    const handleStartRename = useCallback((e: React.MouseEvent, folder: AssetFolder) => {
        e.stopPropagation();
        setEditingFolderId(folder.id);
        setEditingFolderName(folder.name);
    }, []);

    const handleCancelRename = useCallback(() => {
        setEditingFolderId(null);
    }, []);

    const handleRenameChange = useCallback((val: string) => {
        setEditingFolderName(val);
    }, []);

    const handleDeleteFolderClick = useCallback((e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        handleDeleteFolder(id);
    }, [folders]); // handleDeleteFolder depends on folders to find name

    const handlePreviewAsset = useCallback(async (asset: Asset) => {
        try {
            const assetWithUrl = await assetService.getAssetWithURL(asset.id);
            if (assetWithUrl) {
                setPreviewAsset(asset);
                setPreviewUrl(assetWithUrl.url);
            }
        } catch (error) {
            console.error('Failed to load preview:', error);
            addToast('无法预览此文件', 'error');
        }
    }, [addToast]);

    const closePreview = () => {
        if (previewUrl) {
            URL.revokeObjectURL(previewUrl);
        }
        setPreviewAsset(null);
        setPreviewUrl(null);
    };

    const handleDownloadAsset = useCallback(async (asset: Asset) => {
        try {
            const assetWithUrl = await assetService.getAssetWithURL(asset.id);
            if (assetWithUrl) {
                const a = document.createElement('a');
                a.href = assetWithUrl.url;
                a.download = asset.name;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(assetWithUrl.url);
            }
        } catch (error) {
            console.error('Failed to download:', error);
            addToast('下载失败', 'error');
        }
    }, [addToast]);

    // Recursive folder upload logic
    const uploadFilesWithStructure = async (files: FileList | File[], baseFolderId: string | null) => {
        setIsLoading(true);
        addToast('正在准备上传...', 'info');

        console.log('[AssetLibrary] uploadFilesWithStructure started');
        console.log('[AssetLibrary] Files to upload:', files.length);
        console.log('[AssetLibrary] Base folder ID:', baseFolderId);

        try {
            const folderPathMap = new Map<string, string | null>();
            folderPathMap.set('', baseFolderId);

            let uploadedCount = 0;
            let failedCount = 0;

            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                console.log(`[AssetLibrary] Processing file ${i + 1}/${files.length}: ${file.name}`);

                try {
                    const relativePath = (file as any).webkitRelativePath || '';
                    let targetFolderId = baseFolderId;

                    console.log(`[AssetLibrary]   relativePath: "${relativePath}"`);

                    if (relativePath) {
                        const pathParts = relativePath.split('/');
                        pathParts.pop(); // Remove filename

                        console.log(`[AssetLibrary]   pathParts (folders): ${JSON.stringify(pathParts)}`);

                        let currentPath = '';
                        let currentParentId = baseFolderId;

                        for (const part of pathParts) {
                            currentPath = currentPath ? `${currentPath}/${part}` : part;

                            if (folderPathMap.has(currentPath)) {
                                currentParentId = folderPathMap.get(currentPath)!;
                                console.log(`[AssetLibrary]   Folder "${currentPath}" already exists: ${currentParentId}`);
                            } else {
                                console.log(`[AssetLibrary]   Creating folder "${part}" under ${currentParentId}`);
                                const newFolder = await assetService.createFolder(part, currentParentId);
                                folderPathMap.set(currentPath, newFolder.id);
                                currentParentId = newFolder.id;
                                console.log(`[AssetLibrary]   Created folder: ${newFolder.id}`);
                            }
                        }
                        targetFolderId = currentParentId;
                    }

                    console.log(`[AssetLibrary]   Uploading "${file.name}" to folder ${targetFolderId}`);
                    await assetService.uploadAsset(file, targetFolderId);
                    uploadedCount++;
                    console.log(`[AssetLibrary]   ✓ Uploaded successfully (${uploadedCount} total)`);
                } catch (fileError) {
                    console.error(`[AssetLibrary]   ✗ Failed to upload file ${file.name}:`, fileError);
                    failedCount++;
                }
            }

            console.log('[AssetLibrary] ========================================');
            console.log(`[AssetLibrary] Upload complete: ${uploadedCount} success, ${failedCount} failed`);
            console.log('[AssetLibrary] ========================================');

            await loadFolders();
            await loadAssets();

            if (failedCount === 0) {
                addToast(`成功上传 ${uploadedCount} 个文件`, 'success');
            } else {
                addToast(`上传完成: ${uploadedCount} 成功, ${failedCount} 失败`, failedCount < uploadedCount ? 'info' : 'error');
            }
        } catch (error) {
            console.error('[AssetLibrary] Batch upload process failed:', error);
            addToast('上传过程出现异常', 'error');
        } finally {
            setIsLoading(false);
        }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.length) return;
        // Convert to array before clearing input (FileList becomes empty when input is cleared)
        const filesArray = Array.from(e.target.files);
        e.target.value = '';
        uploadFilesWithStructure(filesArray, currentFolderId);
    };

    const handleFolderUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const fileList = e.target.files;
        if (!fileList?.length) {
            console.log('[AssetLibrary] handleFolderUpload: No files selected');
            return;
        }

        // CRITICAL: Convert FileList to Array IMMEDIATELY before any async operation
        // FileList is a live reference - it becomes empty when e.target.value is cleared
        const filesArray: File[] = Array.from(fileList);

        // Clear the input FIRST, then start upload
        e.target.value = '';

        console.log('[AssetLibrary] ========================================');
        console.log('[AssetLibrary] handleFolderUpload triggered');
        console.log('[AssetLibrary] Total files from input:', filesArray.length);

        // Log each file's webkitRelativePath
        for (let i = 0; i < filesArray.length; i++) {
            const file = filesArray[i];
            console.log(`[AssetLibrary] File ${i + 1}:`, {
                name: file.name,
                webkitRelativePath: (file as any).webkitRelativePath,
                size: file.size,
                type: file.type
            });
        }
        console.log('[AssetLibrary] ========================================');

        // Now upload using the copied array
        uploadFilesWithStructure(filesArray, currentFolderId);
    };

    // Drag & Drop handlers
    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        const items = e.dataTransfer.items;
        if (!items || items.length === 0) return;

        // Convert DataTransferItemList to array synchronously (MUST be done before any await)
        const entries: FileSystemEntry[] = [];
        for (let i = 0; i < items.length; i++) {
            const entry = items[i].webkitGetAsEntry();
            if (entry) entries.push(entry);
        }

        console.log('[AssetLibrary] Drop detected, entries:', entries.length, entries.map(e => e.name));

        if (entries.length === 0) {
            // Fallback: try to get files directly
            const dataTransferFiles = e.dataTransfer.files;
            if (dataTransferFiles.length > 0) {
                console.log('[AssetLibrary] Fallback to dataTransfer.files:', dataTransferFiles.length);
                uploadFilesWithStructure(dataTransferFiles, currentFolderId);
                return;
            }
            addToast('未检测到文件', 'info');
            return;
        }

        const files: File[] = [];

        // Helper to read all entries from a directory reader
        const readAllEntries = async (dirReader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> => {
            const allEntries: FileSystemEntry[] = [];
            let readCount = 0;
            const maxReads = 100; // Safety limit

            const readBatch = (): Promise<FileSystemEntry[]> => {
                return new Promise((resolve, reject) => {
                    dirReader.readEntries(
                        (entries) => resolve(entries),
                        (error) => reject(error)
                    );
                });
            };

            // Keep reading until we get an empty batch
            while (readCount < maxReads) {
                try {
                    const batch = await readBatch();
                    console.log(`[AssetLibrary] readEntries batch ${readCount}: ${batch.length} entries`);
                    if (batch.length === 0) break;
                    allEntries.push(...batch);
                    readCount++;
                } catch (err) {
                    console.error('[AssetLibrary] readEntries error:', err);
                    break;
                }
            }

            return allEntries;
        };

        const traverseEntry = async (entry: FileSystemEntry, path = ''): Promise<void> => {
            console.log(`[AssetLibrary] Traversing: ${path}/${entry.name} (isFile: ${entry.isFile}, isDirectory: ${entry.isDirectory})`);

            if (entry.isFile) {
                try {
                    const fileEntry = entry as FileSystemFileEntry;
                    const file = await new Promise<File>((resolve, reject) => {
                        fileEntry.file(resolve, reject);
                    });
                    const fullPath = path ? `${path}/${file.name}` : file.name;
                    Object.defineProperty(file, 'webkitRelativePath', {
                        value: fullPath,
                        writable: false,
                        configurable: true
                    });
                    files.push(file);
                    console.log('[AssetLibrary] ✓ Collected file:', fullPath);
                } catch (err) {
                    console.error('[AssetLibrary] ✗ Failed to read file:', entry.name, err);
                }
            } else if (entry.isDirectory) {
                const dirEntry = entry as FileSystemDirectoryEntry;
                const dirPath = path ? `${path}/${entry.name}` : entry.name;
                console.log('[AssetLibrary] → Entering directory:', dirPath);

                const dirReader = dirEntry.createReader();
                const childEntries = await readAllEntries(dirReader);

                console.log(`[AssetLibrary] Directory "${entry.name}" contains ${childEntries.length} items`);

                // Process each child entry sequentially
                for (const childEntry of childEntries) {
                    await traverseEntry(childEntry, dirPath);
                }
            }
        };

        try {
            addToast('正在读取文件夹结构...', 'info');

            // Process top-level entries sequentially
            for (const entry of entries) {
                await traverseEntry(entry, '');
            }

            console.log('[AssetLibrary] ========================================');
            console.log('[AssetLibrary] Total files collected:', files.length);
            console.log('[AssetLibrary] Files:', files.map(f => (f as any).webkitRelativePath || f.name));
            console.log('[AssetLibrary] ========================================');

            if (files.length > 0) {
                uploadFilesWithStructure(files, currentFolderId);
            } else {
                addToast('未检测到文件', 'info');
            }
        } catch (error) {
            console.error('[AssetLibrary] Drop traversal failed:', error);
            addToast('读取文件失败', 'error');
        }
    };

    const handleItemClick = useCallback((e: React.MouseEvent, id: string) => {
        if (pickerMode) {
            const asset = assets.find(a => a.id === id);
            if (asset && onAssetSelect) onAssetSelect(asset);
            return;
        }

        const currentSelected = selectedIdsRef.current;
        const newSelected = new Set(currentSelected);

        if (e.ctrlKey || e.metaKey) {
            if (newSelected.has(id)) newSelected.delete(id);
            else newSelected.add(id);
        } else if (e.shiftKey && currentSelected.size > 0) {
            // Basic range selection
            const allItems = [...assets.map(a => a.id)];
            const lastSelected = Array.from(currentSelected).pop()!;
            const start = allItems.indexOf(lastSelected);
            const end = allItems.indexOf(id);
            const range = allItems.slice(Math.min(start, end), Math.max(start, end) + 1);
            range.forEach(itemId => newSelected.add(itemId));
        } else {
            // Smart Toggle Mode
            if (newSelected.has(id)) {
                newSelected.delete(id);
            } else {
                newSelected.add(id);
            }
        }
        setSelectedIds(newSelected);
    }, [assets, pickerMode, onAssetSelect]);

    const handleBackgroundClick = (e: React.MouseEvent) => {
        // Clear selection if clicking on the background (not on an item)
        // We check if the default is prevented to ensure we don't clear when clicking a button/item
        if (e.defaultPrevented) return;
        // Also ensure we aren't dragging
        if (isDragging) return;

        setSelectedIds(new Set());
    };

    const handleSelectAll = () => {
        const allVisibleSelected = assets.length > 0 && assets.every(a => selectedIds.has(a.id));

        if (allVisibleSelected) {
            // Deselect all visible assets
            const newSelected = new Set(selectedIds);
            assets.forEach(a => newSelected.delete(a.id));
            setSelectedIds(newSelected);
        } else {
            // Select all visible assets
            const newSelected = new Set(selectedIds);
            assets.forEach(a => newSelected.add(a.id));
            setSelectedIds(newSelected);
        }
    };

    const handleToggleSelection = useCallback((e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setSelectedIds(prev => {
            const newSelected = new Set(prev);
            if (newSelected.has(id)) newSelected.delete(id);
            else newSelected.add(id);
            return newSelected;
        });
    }, []);

    const handleDoubleClick = useCallback((asset: Asset) => {
        if (pickerMode && onAssetSelect) {
            onAssetSelect(asset);
        } else {
            handlePreviewAsset(asset);
        }
    }, [pickerMode, onAssetSelect, handlePreviewAsset]);

    const handleContextMenuCallback = useCallback((e: React.MouseEvent, id: string) => {
        handleContextMenu(e, id);
    }, []);

    const handleBatchDelete = () => {
        if (selectedIds.size === 0) return;
        setDeleteAssetConfirm({
            id: 'batch',
            name: `选中的 ${selectedIds.size} 个文件`,
            isBatch: true
        });
    };

    const confirmBatchDelete = async () => {
        if (!deleteAssetConfirm) return;
        setIsLoading(true);
        try {
            for (const id of Array.from(selectedIds)) {
                await assetService.deleteAsset(id);
            }
            setSelectedIds(new Set());
            await loadAssets();
            addToast('文件已批量删除', 'success');
        } catch (error) {
            console.error('Batch delete failed:', error);
            addToast('部分文件删除失败', 'error');
        } finally {
            setIsLoading(false);
            setDeleteAssetConfirm(null);
        }
    };

    const handleContextMenu = (e: React.MouseEvent, id: string | null = null) => {
        e.preventDefault();
        setContextMenu({ x: e.clientX, y: e.clientY, id });
    };

    const handleCloseContextMenu = () => setContextMenu(null);

    useEffect(() => {
        const handleClickOutside = () => handleCloseContextMenu();
        window.addEventListener('click', handleClickOutside);
        return () => window.removeEventListener('click', handleClickOutside);
    }, []);

    const handleDeleteAsset = useCallback((assetId: string) => {
        const asset = assets.find(a => a.id === assetId);
        if (asset) {
            setDeleteAssetConfirm({ id: assetId, name: asset.name, isBatch: false });
            handleCloseContextMenu();
        }
    }, [assets]);

    const confirmDeleteAsset = async () => {
        if (!deleteAssetConfirm) return;
        try {
            await assetService.deleteAsset(deleteAssetConfirm.id);
            loadAssets();
            addToast('文件已删除', 'success');
        } catch (error) {
            console.error('Failed to delete asset:', error);
            addToast('删除失败', 'error');
        } finally {
            setDeleteAssetConfirm(null);
        }
    };

    const breadcrumbs = useMemo(() => {
        const crumbs: AssetFolder[] = [];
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
    }, [currentFolderId, folders]);

    // Sort Options Config
    const sortOptions: { field: 'name' | 'createdAt' | 'size' | 'format'; label: string }[] = [
        { field: 'name', label: '名称' },
        { field: 'createdAt', label: '日期' },
        { field: 'size', label: '大小' },
        { field: 'format', label: '类型' },
    ];

    // Sorted Assets
    const sortedAssets = useMemo(() => {
        const sorted = [...assets].sort((a, b) => {
            let comparison = 0;
            switch (sortField) {
                case 'name':
                    comparison = a.name.localeCompare(b.name, 'zh-CN');
                    break;
                case 'createdAt':
                    comparison = a.createdAt - b.createdAt;
                    break;
                case 'size':
                    comparison = a.size - b.size;
                    break;
                case 'format':
                    comparison = (a.format || '').localeCompare(b.format || '');
                    break;
            }
            return sortDirection === 'asc' ? comparison : -comparison;
        });
        return sorted;
    }, [assets, sortField, sortDirection]);

    // Close sort dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (sortDropdownRef.current && !sortDropdownRef.current.contains(e.target as Node)) {
                setShowSortDropdown(false);
            }
        };
        if (showSortDropdown) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showSortDropdown]);

    // Render Folder Tree Item (Simple Recursive)
    const renderFolderTree = (parentId: string | null = null, depth = 0) => {
        const childFolders = folders.filter(f => f.parentId === parentId);

        return (
            <div className="space-y-0.5">
                {childFolders.map(folder => (
                    <AssetLibraryFolderItem
                        key={folder.id}
                        folder={folder}
                        depth={depth}
                        isActive={currentFolderId === folder.id}
                        isEditing={editingFolderId === folder.id}
                        editingName={editingFolderName}
                        onSelect={handleFolderSelect}
                        onStartRename={handleStartRename}
                        onDelete={handleDeleteFolderClick}
                        onFinishRename={handleRenameFolder}
                        onCancelRename={handleCancelRename}
                        onRenameChange={handleRenameChange}
                    >
                        {renderFolderTree(folder.id, depth + 1)}
                    </AssetLibraryFolderItem>
                ))}
            </div>
        );
    };

    return (
        <div className={`flex flex-col h-full bg-white ${pickerMode ? 'fixed inset-0 z-50 m-12 rounded-xl shadow-2xl border border-gray-200 overflow-hidden' : ''}`}>

            {/* Header - Simplified */}
            <div className="h-16 border-b border-gray-200 px-6 flex items-center justify-between bg-white shrink-0 z-10 relative shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-50 rounded-lg">
                        <Grid className="text-blue-600" size={20} />
                    </div>
                    <h2 className="text-lg font-bold text-gray-800 tracking-tight">资产库</h2>
                </div>

                <div className="flex items-center gap-4">
                    {/* Search */}
                    <div className="relative group">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" size={16} />
                        <input
                            type="text"
                            placeholder="搜索文件名..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm w-64 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder:text-gray-400"
                        />
                    </div>

                    {onClose && (
                        <div className="w-px h-6 bg-gray-200 mx-1" />
                    )}

                    {onClose && (
                        <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 hover:text-gray-700 transition-colors">
                            <X size={20} />
                        </button>
                    )}
                </div>
            </div>

            <div className="flex flex-1 overflow-hidden bg-gray-50/50">
                {/* Sidebar - Folder Tree - Refined */}
                <div className="w-64 border-r border-gray-200 bg-white p-4 flex flex-col overflow-y-auto shrink-0">
                    <div className="mb-6">
                        <button
                            onClick={() => setIsCreatingFolder(true)}
                            className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm hover:shadow-md active:scale-[0.98]"
                        >
                            <Plus size={18} />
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

                    <div className="flex-1 space-y-6">
                        {/* Quick Access Section */}
                        <div className="space-y-1">
                            <h4 className="px-3 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">快速访问</h4>
                            <div
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activeSection === 'recent' ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-100 text-gray-700'}`}
                                onClick={() => { setActiveSection('recent'); setCurrentFolderId(null); }}
                            >
                                <Clock size={18} />
                                <span className="text-sm font-medium">最近添加</span>
                            </div>
                            <div
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activeSection === 'images' ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-100 text-gray-700'}`}
                                onClick={() => { setActiveSection('images'); setCurrentFolderId(null); }}
                            >
                                <ImageIcon size={18} />
                                <span className="text-sm font-medium">图片</span>
                            </div>
                            <div
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activeSection === 'documents' ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-100 text-gray-700'}`}
                                onClick={() => { setActiveSection('documents'); setCurrentFolderId(null); }}
                            >
                                <FileText size={18} />
                                <span className="text-sm font-medium">文档</span>
                            </div>
                            <div
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activeSection === 'trash' ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-100 text-gray-700'}`}
                                onClick={() => { setActiveSection('trash'); setCurrentFolderId(null); }}
                            >
                                <Trash2 size={18} />
                                <span className="text-sm font-medium">回收站</span>
                            </div>
                        </div>

                        {/* Folders Section */}
                        <div className="space-y-1">
                            <h4 className="px-3 text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center justify-between">
                                <span>文件夹</span>
                            </h4>
                            <div
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${activeSection === 'all' && currentFolderId === null ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-100 text-gray-700'}`}
                                onClick={() => { setActiveSection('all'); setCurrentFolderId(null); }}
                            >
                                <Grid size={18} />
                                <span className="text-sm font-medium flex-1">全部资产</span>
                                <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{assets.length > 0 && activeSection === 'all' && currentFolderId === null ? assets.length : ''}</span>
                            </div>
                            <div className="pt-1">
                                {renderFolderTree()}
                            </div>
                        </div>
                    </div>

                    {/* Storage Widget Footer */}
                    <div className="mt-6 pt-6 border-t border-gray-100">
                        <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                            <div className="flex items-center gap-2 mb-3 text-gray-700">
                                <HardDrive size={18} className="text-blue-500" />
                                <span className="text-sm font-bold">存储空间</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                                <div className="bg-blue-500 h-2 rounded-full w-[65%]" style={{ width: '35%' }}></div>
                            </div>
                            <div className="flex justify-between text-xs text-gray-500 font-mono">
                                <span>1.2 GB</span>
                                <span>5.0 GB</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Main Content - Assets */}
                <div className="flex-1 bg-gray-50/50 p-6 overflow-y-auto flex flex-col">
                    {/* Action Bar & Breadcrumbs */}
                    <div className="flex justify-between items-center mb-6 bg-white p-4 rounded-xl border border-gray-100 shadow-sm shrink-0">
                        {/* Breadcrumbs Area */}
                        <div className="flex items-center">
                            <h3 className="text-lg font-bold text-gray-800 mr-4 flex items-center gap-2">
                                {folders.find(f => f.id === currentFolderId)?.name || '全部资产'}
                                <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs rounded-full font-medium">
                                    {assets.length}
                                </span>
                            </h3>

                            {/* Breadcrumbs - Integrated */}
                            <div className="flex items-center gap-1.5 text-sm text-gray-500 pl-4 border-l border-gray-100">
                                <span
                                    className={`hover:text-blue-600 cursor-pointer transition-colors px-2 py-1 rounded-md ${currentFolderId === null ? 'bg-blue-50 text-blue-700 font-semibold' : 'hover:bg-gray-100'}`}
                                    onClick={() => setCurrentFolderId(null)}
                                >
                                    根目录
                                </span>
                                {breadcrumbs.map((folder, index, arr) => (
                                    <React.Fragment key={folder.id}>
                                        <ChevronRight size={14} className="text-gray-300" />
                                        <span
                                            className={`hover:text-blue-600 cursor-pointer transition-colors px-2 py-1 rounded-md max-w-[120px] truncate ${currentFolderId === folder.id ? 'bg-blue-50 text-blue-700 font-semibold' : 'hover:bg-gray-100'}`}
                                            onClick={() => setCurrentFolderId(folder.id)}
                                            title={folder.name}
                                        >
                                            {folder.name}
                                        </span>
                                    </React.Fragment>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center gap-3">
                            {/* View Toggle */}
                            <div className="flex bg-gray-100 p-1 rounded-lg border border-gray-200">
                                <button
                                    className={`p-1.5 rounded-md transition-all ${viewMode === 'grid' ? 'bg-white shadow-sm text-blue-600 scale-100' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'}`}
                                    onClick={() => setViewMode('grid')}
                                    title="网格视图"
                                >
                                    <Grid size={16} />
                                </button>
                                <button
                                    className={`p-1.5 rounded-md transition-all ${viewMode === 'list' ? 'bg-white shadow-sm text-blue-600 scale-100' : 'text-gray-500 hover:text-gray-700 hover:bg-gray-200/50'}`}
                                    onClick={() => setViewMode('list')}
                                    title="列表视图"
                                >
                                    <ListIcon size={16} />
                                </button>
                            </div>

                            {/* Sort Dropdown */}
                            <div ref={sortDropdownRef} className="relative">
                                <button
                                    onClick={() => setShowSortDropdown(!showSortDropdown)}
                                    className="flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-blue-600 hover:bg-gray-100 rounded-lg text-sm font-medium transition-colors"
                                    title="排序"
                                >
                                    <ArrowUpDown size={16} />
                                    <span className="hidden md:inline">
                                        {sortOptions.find(o => o.field === sortField)?.label}
                                    </span>
                                    {sortDirection === 'asc' ? (
                                        <ArrowUp size={14} className="text-blue-500" />
                                    ) : (
                                        <ArrowDown size={14} className="text-blue-500" />
                                    )}
                                    <ChevronDown size={14} className={`transition-transform ${showSortDropdown ? 'rotate-180' : ''}`} />
                                </button>

                                {showSortDropdown && (
                                    <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl shadow-xl border border-gray-100 py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                                        <div className="px-3 py-1.5 text-xs font-semibold text-gray-400 uppercase tracking-wider">排序方式</div>
                                        {sortOptions.map(option => (
                                            <button
                                                key={option.field}
                                                onClick={() => {
                                                    if (sortField === option.field) {
                                                        setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
                                                    } else {
                                                        setSortField(option.field);
                                                        setSortDirection('asc');
                                                    }
                                                    setShowSortDropdown(false);
                                                }}
                                                className={`w-full flex items-center justify-between px-3 py-2 text-sm transition-colors ${sortField === option.field
                                                    ? 'bg-blue-50 text-blue-700 font-medium'
                                                    : 'text-gray-700 hover:bg-gray-50'
                                                    }`}
                                            >
                                                <span>{option.label}</span>
                                                {sortField === option.field && (
                                                    <span className="flex items-center gap-1 text-xs text-blue-500">
                                                        {sortDirection === 'asc' ? '升序' : '降序'}
                                                        {sortDirection === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                                                    </span>
                                                )}
                                            </button>
                                        ))}
                                        <div className="border-t border-gray-100 mt-2 pt-2 px-3">
                                            <button
                                                onClick={() => {
                                                    setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
                                                    setShowSortDropdown(false);
                                                }}
                                                className="w-full flex items-center justify-center gap-2 py-1.5 text-sm text-gray-600 hover:text-blue-600 rounded-md hover:bg-gray-50 transition-colors"
                                            >
                                                <ArrowUpDown size={14} />
                                                <span>切换 {sortDirection === 'asc' ? '降序' : '升序'}</span>
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="w-px h-6 bg-gray-200" />

                            {selectedIds.size > 0 ? (
                                <>
                                    <button
                                        onClick={handleSelectAll}
                                        className="hidden md:flex items-center gap-2 px-3 py-2 text-gray-600 hover:text-blue-600 hover:bg-gray-100 rounded-lg text-sm font-medium transition-colors"
                                        title={assets.length > 0 && assets.every(a => selectedIds.has(a.id)) ? '取消全选' : '全选'}
                                    >
                                        <div className={`w-4 h-4 rounded border flex items-center justify-center ${assets.length > 0 && assets.every(a => selectedIds.has(a.id)) ? 'bg-blue-600 border-blue-600' : 'border-gray-400'}`}>
                                            {assets.length > 0 && assets.every(a => selectedIds.has(a.id)) && <Check size={10} className="text-white" />}
                                            {selectedIds.size > 0 && selectedIds.size < assets.length && <div className="w-2 h-0.5 bg-blue-600" />}
                                        </div>
                                        <span className="hidden lg:inline">全选</span>
                                    </button>
                                    {/* Batch Link Button */}
                                    {!pickerMode && (
                                        <button
                                            onClick={() => {
                                                setLinkingAssetIds(Array.from(selectedIds));
                                                setShowProductPicker(true);
                                            }}
                                            className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-600 hover:bg-green-100 border border-green-200 rounded-lg text-sm font-semibold transition-colors shadow-sm"
                                        >
                                            <Link2 size={16} />
                                            <span>关联 ({selectedIds.size})</span>
                                        </button>
                                    )}
                                    <button
                                        onClick={handleBatchDelete}
                                        className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 rounded-lg text-sm font-semibold transition-colors shadow-sm"
                                    >
                                        <Trash2 size={16} />
                                        <span>删除 ({selectedIds.size})</span>
                                    </button>
                                </>
                            ) : (
                                <div className="flex gap-2">
                                    <div className="relative">
                                        <button
                                            onClick={() => folderInputRef.current?.click()}
                                            className="flex items-center gap-2 bg-white border border-gray-200 hover:border-blue-400 hover:text-blue-600 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition-all shadow-sm"
                                        >
                                            <FolderPlus size={16} />
                                            <span>传文件夹</span>
                                        </button>
                                        <input
                                            type="file"
                                            ref={folderInputRef}
                                            className="hidden"
                                            onChange={handleFolderUpload}
                                            multiple
                                            // @ts-ignore
                                            webkitdirectory=""
                                            // @ts-ignore
                                            directory=""
                                        />
                                    </div>

                                    <label className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-sm font-semibold cursor-pointer transition-all shadow-sm hover:shadow-md active:scale-95">
                                        <Upload size={16} />
                                        <span>上传文件</span>
                                        <input type="file" className="hidden" multiple onChange={handleFileUpload} />
                                    </label>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Drag and Drop Area Wrapper - Refined */}
                    <div
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                        onContextMenu={(e) => handleContextMenu(e, null)}
                        onClick={handleBackgroundClick} // Add background click handler
                        className={`flex-1 relative min-h-[400px] rounded-2xl transition-all duration-300 ${isDragging
                            ? 'bg-blue-50/80 ring-2 ring-blue-500 ring-dashed shadow-inner'
                            : 'hover:bg-gray-50/30'
                            }`}
                    >
                        {isDragging && (
                            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/60 backdrop-blur-sm rounded-2xl pointer-events-none transition-all">
                                <div className="bg-white p-6 rounded-full shadow-xl mb-4 animate-bounce ring-4 ring-blue-50">
                                    <Upload size={48} className="text-blue-600" />
                                </div>
                                <p className="text-blue-700 font-bold text-xl tracking-tight">松开以上传到此处</p>
                                <p className="text-blue-500 text-sm mt-2 font-medium">支持文件夹和多文件上传</p>
                            </div>
                        )}

                        {/* Loading Indicator */}
                        {isLoading && (
                            <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/80 backdrop-blur-sm rounded-2xl transition-all">
                                <div className="flex flex-col items-center gap-4 bg-white px-8 py-6 rounded-2xl shadow-xl border border-gray-100">
                                    <Loader2 size={36} className="text-blue-600 animate-spin" />
                                    <span className="text-sm text-gray-600 font-medium tracking-wide">处理中...</span>
                                </div>
                            </div>
                        )}

                        {/* Assets Grid/List */}
                        {!isLoading && assets.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-full min-h-[400px] text-gray-400 rounded-2xl border-2 border-dashed border-gray-100 bg-gray-50/50">
                                <div className="bg-white p-4 rounded-full shadow-sm mb-4">
                                    <FolderPlus size={48} className="text-blue-200" strokeWidth={1.5} />
                                </div>
                                <p className="text-lg font-bold text-gray-600">
                                    {searchQuery ? '未找到匹配的资产' : '此文件夹为空'}
                                </p>
                                <p className="text-sm text-gray-500 mt-1 max-w-xs text-center leading-relaxed">
                                    {searchQuery ? '请尝试调整搜索关键词' : '直接拖拽文件到这里，或点击右上角按钮上传'}
                                </p>
                            </div>
                        ) : (
                            <div className="h-full">
                                {viewMode === 'grid' ? (
                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-5 content-start pb-10">
                                        {sortedAssets.map(asset => (
                                            <AssetLibraryGridItem
                                                key={asset.id}
                                                asset={asset}
                                                isSelected={selectedIds.has(asset.id)}
                                                usageCount={assetUsageCounts.get(asset.id) || 0}
                                                isHighlighted={highlightedAssetId === asset.id}
                                                onClick={handleItemClick}
                                                onToggleSelect={handleToggleSelection}
                                                onContextMenu={handleContextMenuCallback}
                                                onDoubleClick={handleDoubleClick}
                                                onPreview={handlePreviewAsset}
                                                onDelete={handleDeleteAsset}
                                                onShowUsage={handleShowUsage}
                                            />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="border border-gray-200 rounded-xl overflow-hidden bg-white shadow-sm">
                                        <table className="w-full text-sm text-left">
                                            <thead className="bg-gray-50 text-gray-500 font-medium border-b border-gray-200">
                                                <tr>
                                                    <th className="px-5 py-3 w-10 text-center cursor-pointer group" onClick={handleSelectAll}>
                                                        <div className={`w-4 h-4 rounded border flex items-center justify-center mx-auto transition-colors ${assets.length > 0 && assets.every(a => selectedIds.has(a.id)) ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white group-hover:border-blue-400'}`}>
                                                            {assets.length > 0 && assets.every(a => selectedIds.has(a.id)) && <Check size={10} className="text-white" />}
                                                            {!assets.every(a => selectedIds.has(a.id)) && assets.some(a => selectedIds.has(a.id)) && <div className="w-2 h-0.5 bg-blue-500" />}
                                                        </div>
                                                    </th>
                                                    <th className="px-5 py-3 font-semibold text-xs uppercase tracking-wider">名称</th>
                                                    <th className="px-5 py-3 font-semibold text-xs uppercase tracking-wider w-24">格式</th>
                                                    <th className="px-5 py-3 font-semibold text-xs uppercase tracking-wider w-32">大小</th>
                                                    <th className="px-5 py-3 font-semibold text-xs uppercase tracking-wider w-40">上传时间</th>
                                                    <th className="px-5 py-3 text-right font-semibold text-xs uppercase tracking-wider w-24">操作</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {sortedAssets.map(asset => (
                                                    <AssetLibraryListItem
                                                        key={asset.id}
                                                        asset={asset}
                                                        isSelected={selectedIds.has(asset.id)}
                                                        usageCount={assetUsageCounts.get(asset.id) || 0}
                                                        isHighlighted={highlightedAssetId === asset.id}
                                                        onClick={handleItemClick}
                                                        onToggleSelect={handleToggleSelection}
                                                        onContextMenu={handleContextMenuCallback}
                                                        onDoubleClick={handleDoubleClick}
                                                        onPreview={handlePreviewAsset}
                                                        onDelete={handleDeleteAsset}
                                                        onShowUsage={handleShowUsage}
                                                    />
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Context Menu */}
            {contextMenu && (
                <div
                    className="fixed bg-white border border-gray-200 rounded-lg shadow-xl py-1 z-[100] min-w-[160px]"
                    style={{ left: contextMenu.x, top: contextMenu.y }}
                    onClick={e => e.stopPropagation()}
                >
                    {contextMenu.id ? (
                        <>
                            {pickerMode ? (
                                <button
                                    className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 hover:text-blue-600 flex items-center gap-2"
                                    onClick={() => {
                                        const asset = assets.find(a => a.id === contextMenu.id);
                                        if (asset && onAssetSelect) onAssetSelect(asset);
                                        handleCloseContextMenu();
                                    }}
                                >
                                    <Check size={14} />
                                    选择此资产
                                </button>
                            ) : (
                                <>
                                    <button
                                        className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 hover:text-blue-600 flex items-center gap-2"
                                        onClick={() => {
                                            const asset = assets.find(a => a.id === contextMenu.id);
                                            if (asset) handlePreviewAsset(asset);
                                            handleCloseContextMenu();
                                        }}
                                    >
                                        <Eye size={14} />
                                        查看详情
                                    </button>
                                    <button
                                        className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 hover:text-blue-600 flex items-center gap-2"
                                        onClick={() => {
                                            const asset = assets.find(a => a.id === contextMenu.id);
                                            if (asset) handleDownloadAsset(asset);
                                            handleCloseContextMenu();
                                        }}
                                    >
                                        <Download size={14} />
                                        下载文件
                                    </button>
                                    <button
                                        className="w-full text-left px-4 py-2 text-sm hover:bg-green-50 hover:text-green-600 flex items-center gap-2"
                                        onClick={() => {
                                            setLinkingAssetIds([contextMenu.id!]);
                                            setShowProductPicker(true);
                                            handleCloseContextMenu();
                                        }}
                                    >
                                        <Link2 size={14} />
                                        关联到产品...
                                    </button>
                                </>
                            )}
                            <div className="border-t border-gray-100 my-1" />
                            <button
                                className="w-full text-left px-4 py-2 text-sm hover:bg-red-50 hover:text-red-600 flex items-center gap-2"
                                onClick={() => {
                                    handleDeleteAsset(contextMenu.id!);
                                    handleCloseContextMenu();
                                }}
                            >
                                <Trash2 size={14} />
                                删除文件
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 hover:text-blue-600 flex items-center gap-2"
                                onClick={() => {
                                    setIsCreatingFolder(true);
                                    handleCloseContextMenu();
                                }}
                            >
                                <FolderPlus size={14} />
                                新建文件夹
                            </button>
                            <button
                                className="w-full text-left px-4 py-2 text-sm hover:bg-blue-50 hover:text-blue-600 flex items-center gap-2"
                                onClick={() => {
                                    folderInputRef.current?.click();
                                    handleCloseContextMenu();
                                }}
                            >
                                <Upload size={14} />
                                上传文件夹
                            </button>
                        </>
                    )}
                </div>
            )}

            {/* Asset Preview Modal */}
            {previewAsset && previewUrl && (
                <div
                    className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm flex items-center justify-center p-8"
                    onClick={closePreview}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden"
                        onClick={e => e.stopPropagation()}
                    >
                        {/* Modal Header */}
                        <div className="flex items-center justify-between p-4 border-b border-gray-200">
                            <div className="flex items-center gap-3">
                                <FileText size={24} className="text-gray-400" />
                                <div>
                                    <h3 className="font-bold text-gray-800">{previewAsset.name}</h3>
                                    <p className="text-xs text-gray-400">
                                        {previewAsset.format?.toUpperCase() || '文件'}
                                        {' • '}{formatSize(previewAsset.size)}
                                        {' • '}{formatDate(previewAsset.createdAt)}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={() => handleDownloadAsset(previewAsset)}
                                    className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-sm font-medium"
                                >
                                    <Download size={16} />
                                    下载
                                </button>
                                <button
                                    onClick={closePreview}
                                    className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                        </div>

                        {/* Modal Content */}
                        <div className="flex-1 overflow-auto p-6 bg-gray-50">
                            {previewAsset.mimeType?.startsWith('image/') ? (
                                <div className="flex items-center justify-center h-full">
                                    <img
                                        src={previewUrl}
                                        alt={previewAsset.name}
                                        className="max-w-full max-h-[60vh] object-contain rounded-lg shadow-lg"
                                    />
                                </div>
                            ) : previewAsset.mimeType === 'application/pdf' ? (
                                <iframe
                                    src={previewUrl}
                                    className="w-full h-[60vh] rounded-lg border border-gray-200"
                                    title={previewAsset.name}
                                />
                            ) : (
                                <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                                    <FileText size={64} className="mb-4 text-gray-300" />
                                    <p className="text-lg font-medium text-gray-500">无法预览此文件类型</p>
                                    <p className="text-sm">{previewAsset.format?.toUpperCase()} 文件</p>
                                    <button
                                        onClick={() => handleDownloadAsset(previewAsset)}
                                        className="mt-4 flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                                    >
                                        <Download size={18} />
                                        下载文件查看
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer - File Details */}
                        <div className="p-4 border-t border-gray-200 bg-white">
                            <div className="grid grid-cols-4 gap-4 text-sm">
                                <div>
                                    <span className="text-gray-400">文件格式</span>
                                    <p className="font-medium text-gray-800">{previewAsset.format?.toUpperCase()}</p>
                                </div>
                                <div>
                                    <span className="text-gray-400">文件大小</span>
                                    <p className="font-medium text-gray-800">{formatSize(previewAsset.size)}</p>
                                </div>
                                <div>
                                    <span className="text-gray-400">上传时间</span>
                                    <p className="font-medium text-gray-800">{new Date(previewAsset.createdAt).toLocaleDateString()}</p>
                                </div>
                                <div>
                                    <span className="text-gray-400">MIME类型</span>
                                    <p className="font-medium text-gray-800 truncate" title={previewAsset.mimeType}>{previewAsset.mimeType || '未知'}</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal for Assets */}
            <DeleteConfirmationModal
                isOpen={!!deleteAssetConfirm}
                onClose={() => setDeleteAssetConfirm(null)}
                onConfirm={deleteAssetConfirm?.isBatch ? confirmBatchDelete : confirmDeleteAsset}
                itemName={deleteAssetConfirm?.name}
            />

            {/* Delete Folder Confirmation Modal */}
            {deleteFolderConfirm && (
                <div
                    className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm flex items-center justify-center p-8"
                    onClick={() => setDeleteFolderConfirm(null)}
                >
                    <div
                        className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 transform transition-all border border-gray-100"
                        onClick={e => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-4 mb-6">
                            <div className="flex-shrink-0 bg-red-50 p-3 rounded-full">
                                <Trash2 className="w-6 h-6 text-red-500" />
                            </div>
                            <div className="flex-grow">
                                <h3 className="text-lg font-bold text-gray-900 mb-1">确认删除文件夹?</h3>
                                <p className="text-sm text-gray-500">
                                    您确定要删除 <span className="font-medium text-gray-800">"{deleteFolderConfirm.folderName}"</span> 吗？
                                </p>
                            </div>
                        </div>

                        <div className="space-y-3 mb-6">
                            <button
                                onClick={() => executeDeleteFolder(false)}
                                className="w-full p-4 border border-gray-100 rounded-xl hover:border-blue-200 hover:bg-blue-50/50 transition-all text-left group"
                            >
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-blue-50 rounded-lg group-hover:bg-blue-100 transition-colors">
                                        <Folder size={20} className="text-blue-500" />
                                    </div>
                                    <div>
                                        <p className="font-semibold text-gray-800 text-sm">仅删除文件夹</p>
                                        <p className="text-xs text-gray-500 mt-0.5">内容（文件和子文件夹）将保留并移至上级目录。</p>
                                    </div>
                                </div>
                            </button>

                            <button
                                onClick={() => executeDeleteFolder(true)}
                                className="w-full p-4 border border-gray-100 rounded-xl hover:border-red-200 hover:bg-red-50/50 transition-all text-left group"
                            >
                                <div className="flex items-start gap-3">
                                    <div className="p-2 bg-red-50 rounded-lg group-hover:bg-red-100 transition-colors">
                                        <Trash2 size={20} className="text-red-500" />
                                    </div>
                                    <div>
                                        <p className="font-semibold text-red-600 text-sm">删除所有内容</p>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            永久删除文件夹及其中的所有内容。此操作不可恢复。
                                        </p>
                                    </div>
                                </div>
                            </button>
                        </div>

                        <div className="flex justify-end pt-2 border-t border-gray-50">
                            <button
                                onClick={() => setDeleteFolderConfirm(null)}
                                className="px-5 py-2 text-gray-500 hover:text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-100 transition-colors"
                            >
                                取消
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Product Picker Modal for Linking Assets */}
            <ProductPickerModal
                isOpen={showProductPicker}
                onClose={() => {
                    setShowProductPicker(false);
                    setLinkingAssetIds([]);
                }}
                onSelect={handleLinkToProduct}
                title={`关联资产到产品`}
                description={linkingAssetIds.length > 1
                    ? `将选中的 ${linkingAssetIds.length} 个资产关联到目标产品`
                    : '选择要关联的目标产品'
                }
            />

            {/* Asset Usage Details Modal */}
            <AssetUsageModal
                isOpen={!!usageModalAsset}
                onClose={() => setUsageModalAsset(null)}
                assetId={usageModalAsset?.id || ''}
                assetName={usageModalAsset?.name || ''}
                onUnlink={loadUsageCounts}
            />
        </div>
    );
}
