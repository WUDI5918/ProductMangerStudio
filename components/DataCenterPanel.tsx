import React, { useState, useMemo, useEffect } from 'react';
import { useData } from '../context/DataContext.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { LibraryItem, ProductFile, FileCategory, CustomComponent, CustomComponentField } from '../types.ts';
import { FileText, Image, Box, Paperclip, Upload, Trash2, Eye, Search, Edit2, Check, ExternalLink, Table2, ChevronDown, ChevronRight, Cpu, Plus, X, Settings } from 'lucide-react';
import ThreeDViewer from './ThreeDViewer.tsx';
import { DatabaseIcon } from './Icons.tsx';
import * as XLSX from 'xlsx';
import { v4 as uuidv4 } from 'uuid';

interface DataCenterPanelProps {
    items: LibraryItem[];
}

const FILE_TABS: { id: FileCategory; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'manual', label: '产品手册', icon: FileText },
    { id: 'guide', label: '指导手册', icon: FileText },
    { id: '2d', label: '2D图纸', icon: Image },
    { id: '3d', label: '3D图纸', icon: Box },
    { id: 'bom', label: '产品BOM', icon: Table2 },
    { id: 'attachment', label: '其他附件', icon: Paperclip },
];

const DataCenterPanel: React.FC<DataCenterPanelProps> = ({ items }) => {
    const { getFiles, addFile, removeFile } = useData();
    const { updateLibraryItem } = useLibrary();
    const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
        return localStorage.getItem('dc_selectedItemId') || (items.length > 0 ? items[0].id : null);
    });
    const [activeTab, setActiveTab] = useState<string>(() => {
        return (localStorage.getItem('dc_activeTab')) || 'manual';
    });
    const [searchTerm, setSearchTerm] = useState(() => {
        return localStorage.getItem('dc_searchTerm') || '';
    });
    const [previewFile, setPreviewFile] = useState<ProductFile | null>(null);
    const [files, setFiles] = useState<ProductFile[]>([]);

    // Editable fields state
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState<{ partNumber: string; description: string }>({ partNumber: '', description: '' });

    // Preview image state
    const [mainImageUrl, setMainImageUrl] = useState<string | null>(null);

    // BOM data state
    const [bomData, setBomData] = useState<{ headers: string[]; rows: string[][] } | null>(null);
    const [activeBomFileId, setActiveBomFileId] = useState<string | null>(() => {
        const saved = localStorage.getItem('dc_activeBomFileId');
        return saved && saved !== '' ? saved : null;
    });
    const [isBomCollapsed, setIsBomCollapsed] = useState(() => localStorage.getItem('dc_isBomCollapsed') === 'true');

    // Custom Components Modal state
    const [showComponentsModal, setShowComponentsModal] = useState(false);

    useEffect(() => {
        if (selectedItemId) {
            localStorage.setItem('dc_selectedItemId', selectedItemId);
        } else {
            localStorage.removeItem('dc_selectedItemId');
        }
    }, [selectedItemId]);

    useEffect(() => {
        localStorage.setItem('dc_activeTab', activeTab);
    }, [activeTab]);

    useEffect(() => {
        localStorage.setItem('dc_activeBomFileId', activeBomFileId || '');
    }, [activeBomFileId]);

    useEffect(() => {
        localStorage.setItem('dc_isBomCollapsed', String(isBomCollapsed));
    }, [isBomCollapsed]);

    useEffect(() => {
        localStorage.setItem('dc_searchTerm', searchTerm);
    }, [searchTerm]);

    // Parse BOM Excel file
    const parseBomFile = async (file: ProductFile) => {
        console.log('parseBomFile called for:', file.name, file.id);
        if (!['xlsx', 'xls', 'csv'].includes(file.format)) {
            console.log('Unsupported BOM format:', file.format);
            return;
        }

        try {
            let arrayBuffer: ArrayBuffer;

            // Handle both DataURL (from fresh upload) and ObjectURL (from IndexedDB)
            if (file.url.startsWith('data:')) {
                // DataURL format - decode base64
                const base64 = file.url.split(',')[1];
                if (!base64) {
                    console.error('No base64 data found in DataURL');
                    return;
                }
                const binaryString = atob(base64);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }
                arrayBuffer = bytes.buffer;
            } else if (file.url.startsWith('blob:')) {
                // ObjectURL format - fetch the blob
                const response = await fetch(file.url);
                const blob = await response.blob();
                arrayBuffer = await blob.arrayBuffer();
            } else {
                console.error('Unknown URL format:', file.url.substring(0, 50));
                return;
            }

            const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const firstSheet = workbook.Sheets[sheetName];
            const jsonData: any[][] = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });

            console.log('BOM JSON parsed, rows:', jsonData.length);

            if (jsonData.length > 0) {
                const headers = jsonData[0].map((h: any) => String(h || ''));
                const rows = jsonData.slice(1).map((row: any[]) => row.map(cell => String(cell ?? '')));
                setBomData({ headers, rows });
                setActiveBomFileId(file.id);
                console.log('setBomData successfully called');
            } else {
                console.warn('BOM file is empty');
                setBomData(null);
            }
        } catch (error) {
            console.error('Failed to parse BOM file:', error);
            setBomData(null);
        }
    };

    // Fetch files when item selected
    React.useEffect(() => {
        if (selectedItemId) {
            getFiles(selectedItemId).then(allFiles => {
                setFiles(allFiles);
                // Set initial main image from 2D files
                const images = allFiles.filter(f => f.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(f.format));
                setMainImageUrl(images.length > 0 ? images[0].url : null);

                // Reset BOM data so it can be re-parsed for the new product
                setBomData(null);
            });
        } else {
            setFiles([]);
            setMainImageUrl(null);
            setBomData(null);
            setActiveBomFileId(null);
        }
    }, [selectedItemId, getFiles]);

    // Auto-parse BOM file when files load or activeBomFileId changes
    useEffect(() => {
        console.log('Auto-parse effect triggered:', { activeBomFileId, filesCount: files.length, hasBomData: !!bomData });
        if (activeBomFileId && files.length > 0) {
            const bomFile = files.find(f => f.id === activeBomFileId && f.category === 'bom');
            if (bomFile) {
                if (!bomData) {
                    console.log('Auto-parsing file:', bomFile.name);
                    parseBomFile(bomFile);
                }
            } else {
                console.log('Persisted BOM file not found in current product, clearing');
                setActiveBomFileId(null);
                setBomData(null);
            }
        } else if (!activeBomFileId && bomData) {
            setBomData(null);
        }
    }, [files, activeBomFileId, bomData]);

    console.log('DataCenterPanel rendering, states:', { activeTab, selectedItemId, activeBomFileId, hasBomData: !!bomData });

    const selectedItem = useMemo(() => items.find(i => i.id === selectedItemId), [items, selectedItemId]);

    // Sync edit form with selected item
    useEffect(() => {
        if (selectedItem) {
            setEditForm({
                partNumber: selectedItem.partNumber || '',
                description: selectedItem.description || ''
            });
            setIsEditing(false);
        }
    }, [selectedItem]);

    const handleSaveInfo = () => {
        if (!selectedItem) return;
        const updatedItem = {
            ...selectedItem,
            partNumber: editForm.partNumber,
            description: editForm.description
        };
        updateLibraryItem(updatedItem);
        setIsEditing(false);
    };

    const filteredItems = useMemo(() => {
        if (!searchTerm) return items;
        return items.filter(i =>
            i.generatedName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            i.productName.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [items, searchTerm]);

    const currentFiles = useMemo(() => {
        return files.filter(f => f.category === activeTab);
    }, [files, activeTab]);

    // Dynamic Tabs from Custom Components
    const dynamicTabs = useMemo(() => {
        if (!selectedItem.customComponents) return FILE_TABS;

        const componentTabs = Array.from(new Set(selectedItem.customComponents
            .map(c => c.tabName)
            .filter((name): name is string => !!name)
        )).map(name => ({
            id: `comp_${name}`,
            label: name,
            icon: Cpu,
            isComponent: true
        }));

        return [...FILE_TABS, ...componentTabs];
    }, [selectedItem.customComponents]);

    const activeComponents = useMemo(() => {
        if (!activeTab.startsWith('comp_')) return [];
        const tabName = activeTab.replace('comp_', '');
        return selectedItem.customComponents?.filter(c => c.tabName === tabName) || [];
    }, [selectedItem.customComponents, activeTab]);

    const previewImages = useMemo(() => {
        return files.filter(f => f.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(f.format));
    }, [files]);

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!selectedItemId || !e.target.files?.[0]) return;
        const file = e.target.files[0];

        const reader = new FileReader();
        reader.onload = async (event) => {
            const result = event.target?.result as string;
            const newFile: ProductFile = {
                id: Date.now().toString(),
                name: file.name,
                category: activeTab as FileCategory,
                url: result,
                format: file.name.split('.').pop()?.toLowerCase() || '',
                size: file.size,
                uploadDate: new Date().toISOString(),
            };

            setFiles(prev => [...prev, newFile]);
            await addFile(selectedItemId, newFile);

            // If it's a 2D image and we don't have a main image yet, set it
            if (activeTab === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(newFile.format) && !mainImageUrl) {
                setMainImageUrl(result);
            }
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };



    const handleRemove = async (fileId: string) => {
        if (!selectedItemId) return;
        const removedFile = files.find(f => f.id === fileId);
        setFiles(prev => prev.filter(f => f.id !== fileId));
        await removeFile(selectedItemId, fileId);

        // If we removed the main image, pick another one
        if (removedFile?.url === mainImageUrl) {
            const remainingImages = files.filter(f => f.id !== fileId && f.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(f.format));
            setMainImageUrl(remainingImages.length > 0 ? remainingImages[0].url : null);
        }

        // Clear BOM data if removed
        if (removedFile?.id === activeBomFileId) {
            setBomData(null);
            setActiveBomFileId(null);
        }
    };

    const renderFilePreview = (file: ProductFile) => {
        if (file.category === '3d') {
            return (
                <div className="h-96 w-full border rounded-lg bg-gray-100 relative shadow-inner">
                    <ThreeDViewer url={file.url} format={file.format} />
                </div>
            );
        }
        if (file.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(file.format)) {
            return <img src={file.url} alt={file.name} className="max-h-96 max-w-full object-contain mx-auto shadow-sm rounded-lg" />;
        }
        if (file.format === 'pdf') {
            return <iframe src={file.url} className="w-full h-[600px] border rounded shadow-sm" title={file.name}></iframe>;
        }

        return (
            <div className="flex flex-col items-center justify-center h-64 bg-gray-50 text-gray-500 rounded-lg border border-dashed border-gray-300">
                <Paperclip className="h-12 w-12 text-gray-300 mb-4" />
                <p>暂不支持该格式在线预览</p>
                <a href={file.url} download={file.name} className="mt-4 text-orange-500 font-medium hover:underline">下载文件查看</a>
            </div>
        );
    };

    return (
        <div className="flex h-full bg-slate-50 rounded-xl shadow-xl border border-gray-200 overflow-hidden">
            {/* Sidebar List */}
            <div className="w-80 border-r border-gray-200 flex flex-col bg-white">
                <div className="p-4 border-b border-gray-100 bg-white sticky top-0 z-20">
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="搜索产品型号..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm transition-all focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-gray-50"
                        />
                    </div>
                </div>
                <div className="flex-grow overflow-y-auto custom-scrollbar">
                    {filteredItems.map(item => (
                        <button
                            key={item.id}
                            onClick={() => { setSelectedItemId(item.id); setPreviewFile(null); }}
                            className={`w-full text-left p-4 pr-3 border-b border-gray-50 hover:bg-orange-50 transition-all group ${selectedItemId === item.id
                                ? 'bg-orange-50 border-l-4 border-l-orange-500'
                                : 'border-l-4 border-l-transparent'
                                }`}
                        >
                            <div className="font-semibold text-gray-800 truncate group-hover:text-orange-600 transition-colors">{item.generatedName}</div>
                            <div className="text-xs text-gray-500 mt-1 flex justify-between items-end">
                                <span className="truncate flex-grow mr-2">{item.productName}</span>
                                {item.partNumber && <span className="bg-gray-200 px-1.5 rounded-sm font-mono scale-90">{item.partNumber}</span>}
                            </div>
                        </button>
                    ))}
                    {filteredItems.length === 0 && (
                        <div className="p-12 text-center">
                            <DatabaseIcon className="h-12 w-12 text-gray-200 mx-auto" />
                            <div className="mt-4 text-gray-400 text-sm">无匹配项</div>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-grow flex flex-col h-full overflow-hidden bg-white">
                {selectedItem ? (
                    <>
                        {/* Premium Header Layout */}
                        <div className="p-8 border-b border-gray-100 bg-white">
                            <div className="flex gap-10">
                                {/* Left: Image Preview Section */}
                                <div className="w-72 flex-shrink-0">
                                    <div className="aspect-square w-72 bg-white rounded-xl border border-gray-100 shadow-lg overflow-hidden flex items-center justify-center p-4 group relative">
                                        {mainImageUrl ? (
                                            <img src={mainImageUrl} alt="Product Main" className="max-w-full max-h-full object-contain transition-transform group-hover:scale-105" />
                                        ) : (
                                            <div className="flex flex-col items-center justify-center text-gray-300">
                                                <Image className="h-20 w-20 mb-2 opacity-20" />
                                                <span className="text-sm font-medium opacity-50">暂无产品图</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Thumbnails */}
                                    {previewImages.length > 0 && (
                                        <div className="flex gap-2 mt-4 overflow-x-auto pb-2 custom-scrollbar">
                                            {previewImages.map((img) => (
                                                <button
                                                    key={img.id}
                                                    onClick={() => setMainImageUrl(img.url)}
                                                    className={`w-16 h-16 rounded-lg border-2 flex-shrink-0 transition-all ${mainImageUrl === img.url ? 'border-orange-500 shadow-md ring-2 ring-orange-100' : 'border-gray-100 grayscale hover:grayscale-0'}`}
                                                >
                                                    <img src={img.url} className="w-full h-full object-contain p-1" alt="Thumbnail" />
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                    {/* 3D View Shortcut */}
                                    <button
                                        onClick={() => setActiveTab('3d')}
                                        className="mt-6 flex items-center gap-2 text-teal-600 font-semibold hover:text-teal-700 transition-colors group"
                                    >
                                        <Box className="h-5 w-5 group-hover:rotate-12 transition-transform" />
                                        <span>3D视图与CAD下载</span>
                                    </button>
                                </div>

                                {/* Right: Product Details Section */}
                                <div className="flex-grow relative pt-2">
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <h1 className="text-4xl font-extrabold text-gray-900 tracking-tight leading-tight">
                                                {selectedItem.generatedName}
                                                <span className="text-gray-400 font-medium ml-3 select-none">—</span>
                                                <span className="text-2xl text-gray-500 font-semibold ml-3">{selectedItem.productName}</span>
                                            </h1>

                                            {/* Brand Tag */}
                                            <div className="mt-2 text-sm">
                                                <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded font-bold uppercase tracking-wider text-[10px]">{selectedItem.brand}</span>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => setShowComponentsModal(true)}
                                                className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-full transition-all"
                                                title="配置自定义组件"
                                            >
                                                <Settings className="h-6 w-6" />
                                            </button>
                                            {!isEditing && (
                                                <button
                                                    onClick={() => setIsEditing(true)}
                                                    className="p-2 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-full transition-all"
                                                    title="编辑产品信息"
                                                >
                                                    <Edit2 className="h-6 w-6" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Editable Area */}
                                    {isEditing ? (
                                        <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 mt-4 space-y-5 animate-in fade-in slide-in-from-top-2">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 px-1">订货号 (Part NO.)</label>
                                                <input
                                                    type="text"
                                                    value={editForm.partNumber}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, partNumber: e.target.value }))}
                                                    className="w-full p-3 border border-slate-300 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-mono text-lg bg-white"
                                                    placeholder="请输入订货号, 如: 2907919"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 px-1">详细描述</label>
                                                <textarea
                                                    value={editForm.description}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                                                    className="w-full p-4 border border-slate-300 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all h-32 resize-none leading-relaxed bg-white"
                                                    placeholder="请输入产品详细功能描述、额定参数等..."
                                                />
                                            </div>
                                            <div className="flex justify-end gap-3 pt-2">
                                                <button
                                                    onClick={() => setIsEditing(false)}
                                                    className="px-6 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors shadow-sm"
                                                >
                                                    取消
                                                </button>
                                                <button
                                                    onClick={handleSaveInfo}
                                                    className="px-8 py-2.5 text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 rounded-xl transition-all shadow-lg hover:shadow-orange-200 flex items-center gap-2"
                                                >
                                                    <Check className="h-4 w-4" /> 保存信息
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="mt-2">
                                            <div className="text-5xl font-light text-slate-300 tracking-tighter mb-6 font-mono">
                                                {selectedItem.partNumber || <span className="opacity-40 italic text-2xl">未设置订货号</span>}
                                            </div>
                                            <div className="text-slate-600 text-lg leading-relaxed max-w-2xl whitespace-pre-wrap">
                                                {selectedItem.description || <span className="text-slate-400 italic font-normal text-base">该型号暂无详细描述信息...</span>}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex border-b border-gray-200 bg-gray-50 px-6 overflow-x-auto">
                            {dynamicTabs.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => { setActiveTab(tab.id); setPreviewFile(null); }}
                                    className={`flex items-center gap-2 px-6 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap ${activeTab === tab.id
                                        ? 'border-orange-500 text-orange-600 bg-white'
                                        : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                                        }`}
                                >
                                    <tab.icon className="h-4 w-4" />
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Content Area */}
                        <div className="flex-grow p-6 overflow-y-auto bg-gray-50/50">
                            {/* Upload Section Header */}
                            <div className="mb-6 flex justify-between items-center">
                                <h3 className="text-lg font-semibold text-gray-800">{dynamicTabs.find(t => t.id === activeTab)?.label}列表</h3>
                                {!activeTab.startsWith('comp_') && (
                                    <label className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-md hover:bg-orange-600 cursor-pointer transition-colors shadow-sm">
                                        <Upload className="h-4 w-4" />
                                        <span>上传文件</span>
                                        <input
                                            type="file"
                                            className="hidden"
                                            onChange={handleFileUpload}
                                            accept={(() => {
                                                if (activeTab === '3d') return '.glb,.gltf,.stp,.step';
                                                if (activeTab === '2d') return '.png,.jpg,.svg,.dwg,.dxf,.pdf';
                                                if (activeTab === 'bom') return '.xlsx,.xls,.csv';
                                                return '*';
                                            })()}
                                        />
                                    </label>
                                )}
                            </div>

                            {/* Render logic based on tab type */}
                            {activeTab.startsWith('comp_') ? (
                                <div className="space-y-6">
                                    {activeComponents.map((comp) => (
                                        <div key={comp.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                                            <div className="bg-gray-50 px-6 py-3 border-b border-gray-100 font-bold text-gray-800 flex items-center gap-2">
                                                <Cpu className="h-4 w-4 text-blue-500" />
                                                {comp.name}
                                            </div>
                                            <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                                {comp.fields.map((field) => (
                                                    <div key={field.id} className="flex flex-col gap-1">
                                                        <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">{field.key}</span>
                                                        <span className="font-mono text-gray-800 border-b border-gray-100 pb-1">{field.value}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ))}
                                    {activeComponents.length === 0 && (
                                        <div className="text-center py-12 text-gray-400">
                                            <p>该标签页下暂无组件，请点击右上角配置按钮添加。</p>
                                        </div>
                                    )}
                                </div>
                            ) : activeTab === 'bom' ? (
                                <div className="space-y-6">
                                    {/* BOM Files List */}
                                    <div className="flex flex-wrap gap-3">
                                        {currentFiles.map(file => (
                                            <div
                                                key={file.id}
                                                className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 cursor-pointer transition-all ${activeBomFileId === file.id
                                                    ? 'bg-teal-50 border-teal-500 shadow-md'
                                                    : 'bg-white border-gray-200 hover:border-teal-300 hover:shadow-sm'
                                                    }`}
                                                onClick={() => parseBomFile(file)}
                                            >
                                                <Table2 className={`h-5 w-5 ${activeBomFileId === file.id ? 'text-teal-600' : 'text-gray-400'}`} />
                                                <div>
                                                    <div className="font-medium text-gray-800 text-sm">{file.name}</div>
                                                    <div className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</div>
                                                </div>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleRemove(file.id); }}
                                                    className="ml-2 text-gray-400 hover:text-red-500 transition-colors"
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </button>
                                            </div>
                                        ))}
                                    </div>

                                    {currentFiles.length === 0 && (
                                        <div className="text-center py-16 text-gray-400 bg-white rounded-xl border-2 border-dashed border-gray-200">
                                            <Table2 className="h-16 w-16 mx-auto text-gray-200 mb-4" />
                                            <p className="font-medium">暂无BOM文件</p>
                                            <p className="text-sm mt-1">点击右上角上传 Excel 或 CSV 格式的 BOM 清单</p>
                                        </div>
                                    )}

                                    {/* BOM Table Preview */}
                                    {bomData && (
                                        <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
                                            <div
                                                className="bg-gradient-to-r from-teal-600 to-teal-500 px-6 py-4 flex justify-between items-center cursor-pointer select-none group"
                                                onClick={() => setIsBomCollapsed(!isBomCollapsed)}
                                            >
                                                <h4 className="text-white font-bold text-lg flex items-center gap-2">
                                                    <Table2 className="h-5 w-5" />
                                                    BOM 物料清单预览
                                                    <span className="ml-2 transition-transform duration-200">
                                                        {isBomCollapsed ? <ChevronRight className="h-5 w-5 opacity-70" /> : <ChevronDown className="h-5 w-5 opacity-70" />}
                                                    </span>
                                                </h4>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-teal-100 text-sm">{bomData.rows.length} 条记录</span>
                                                    <div className="text-teal-200 opacity-0 group-hover:opacity-100 transition-opacity text-xs">
                                                        {isBomCollapsed ? '点击展开' : '点击收起'}
                                                    </div>
                                                </div>
                                            </div>

                                            {!isBomCollapsed && (
                                                <div className="overflow-auto max-h-[500px] animate-in slide-in-from-top-2 duration-200">
                                                    <table className="w-full text-sm">
                                                        <thead className="bg-gray-50 sticky top-0 z-10">
                                                            <tr>
                                                                <th className="px-4 py-3 text-left font-bold text-gray-600 border-b border-gray-200 bg-gray-50">#</th>
                                                                {bomData.headers.map((header, idx) => (
                                                                    <th key={idx} className="px-4 py-3 text-left font-bold text-gray-600 border-b border-gray-200 bg-gray-50 whitespace-nowrap">
                                                                        {header || `列${idx + 1}`}
                                                                    </th>
                                                                ))}
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {bomData.rows.map((row, rowIdx) => (
                                                                <tr key={rowIdx} className="hover:bg-teal-50/50 transition-colors border-b border-gray-100 last:border-b-0">
                                                                    <td className="px-4 py-3 text-gray-400 font-mono text-xs">{rowIdx + 1}</td>
                                                                    {bomData.headers.map((_, colIdx) => (
                                                                        <td key={colIdx} className="px-4 py-3 text-gray-700 whitespace-nowrap">
                                                                            {row[colIdx] || '-'}
                                                                        </td>
                                                                    ))}
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Files Grid */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {currentFiles.map(file => (
                                            <div key={file.id} className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow group">
                                                <div className="flex items-start justify-between">
                                                    <div className="flex items-center gap-3 overflow-hidden">
                                                        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                                            {activeTab === '3d' ? <Box className="h-6 w-6" /> :
                                                                activeTab === '2d' ? <Image className="h-6 w-6" /> :
                                                                    <FileText className="h-6 w-6" />}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <h4 className="font-medium text-gray-900 truncate" title={file.name}>{file.name}</h4>
                                                            <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB • {new Date(file.uploadDate).toLocaleDateString()}</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleRemove(file.id)}
                                                        className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>

                                                <div className="mt-4 pt-4 border-t border-gray-100 flex gap-2">
                                                    <button
                                                        onClick={() => setPreviewFile(file)}
                                                        className="flex-1 flex items-center justify-center gap-2 py-1.5 text-sm text-gray-700 bg-gray-50 hover:bg-gray-100 rounded border border-gray-200 transition-colors"
                                                    >
                                                        <Eye className="h-3 w-3" /> 预览
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {currentFiles.length === 0 && (
                                        <div className="text-center py-12 text-gray-400 bg-white rounded-lg border border-dashed border-gray-300">
                                            <p>暂无文件，点击右上角上传</p>
                                        </div>
                                    )}
                                </>
                            )}

                            {/* Preview Modal */}
                            {previewFile && (
                                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-8 backdrop-blur-sm">
                                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[80vh] flex flex-col overflow-hidden">
                                        <div className="flex justify-between items-center p-4 border-b">
                                            <h3 className="font-semibold text-lg">{previewFile.name}</h3>
                                            <button onClick={() => setPreviewFile(null)} className="text-gray-500 hover:text-gray-700">✕</button>
                                        </div>
                                        <div className="flex-grow overflow-auto p-4 bg-gray-100 flex items-center justify-center">
                                            {renderFilePreview(previewFile)}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Custom Components Config Modal */}
                            {showComponentsModal && (
                                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-8 backdrop-blur-sm">
                                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                                        <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-white z-10">
                                            <div>
                                                <h3 className="font-bold text-xl text-gray-800 flex items-center gap-2">
                                                    <Cpu className="h-6 w-6 text-blue-600" />
                                                    自定义组件配置
                                                </h3>
                                                <p className="text-sm text-gray-500 mt-1">为 <span className="font-semibold text-gray-700">{selectedItem.generatedName}</span> 配置额外的技术参数和组件</p>
                                            </div>
                                            <button onClick={() => setShowComponentsModal(false)} className="p-2 hover:bg-gray-100 rounded-full text-gray-500 transition-colors">
                                                <X className="h-6 w-6" />
                                            </button>
                                        </div>

                                        <div className="flex-grow overflow-y-auto p-8 bg-gray-50/50 space-y-6">
                                            <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex items-start gap-3">
                                                <div className="bg-white p-1.5 rounded text-blue-600 shadow-sm border border-blue-100">
                                                    <Settings className="h-4 w-4" />
                                                </div>
                                                <div>
                                                    <h4 className="text-blue-700 font-bold text-sm">如何使用?</h4>
                                                    <p className="text-blue-600/80 text-xs mt-1 leading-relaxed">
                                                        您可以添加自定义组件模块（如"电气参数"、"机械结构"），并在每个模块中添加任意数量的键值对参数。
                                                        这些数据将随产品型号一起保存。
                                                    </p>
                                                </div>
                                            </div>

                                            {selectedItem.customComponents?.map((comp, compIdx) => (
                                                <div key={comp.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden group">
                                                    <div className="bg-gray-50 px-6 py-4 flex flex-col gap-3 border-b border-gray-100">
                                                        <div className="flex justify-between items-center">
                                                            <div className="flex items-center gap-3 flex-1">
                                                                <div className="bg-white p-2 rounded-md border border-gray-200 shadow-sm">
                                                                    <Cpu className="h-4 w-4 text-gray-500" />
                                                                </div>
                                                                <input
                                                                    className="font-bold text-gray-800 bg-transparent focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 rounded px-2 py-1 transition-all flex-1"
                                                                    value={comp.name}
                                                                    placeholder="组件名称"
                                                                    onChange={(e) => {
                                                                        const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                        updatedComponents[compIdx].name = e.target.value;
                                                                        updateLibraryItem({ ...selectedItem, customComponents: updatedComponents });
                                                                    }}
                                                                />
                                                            </div>
                                                            <button
                                                                onClick={() => {
                                                                    const updatedComponents = selectedItem.customComponents?.filter(c => c.id !== comp.id);
                                                                    updateLibraryItem({ ...selectedItem, customComponents: updatedComponents });
                                                                }}
                                                                className="text-gray-400 hover:text-red-500 transition-colors p-2"
                                                                title="删除组件"
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                        <div className="flex items-center gap-2 pl-[3.25rem]">
                                                            <span className="text-xs font-bold text-gray-400 uppercase">所属标签页:</span>
                                                            <input
                                                                className="text-xs text-blue-600 bg-blue-50 focus:bg-white border-none focus:ring-1 focus:ring-blue-500 rounded px-2 py-1 transition-all w-48"
                                                                value={comp.tabName || ''}
                                                                placeholder="输入标签页名称 (如有多个组件可归为一类)"
                                                                onChange={(e) => {
                                                                    const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                    updatedComponents[compIdx].tabName = e.target.value;
                                                                    updateLibraryItem({ ...selectedItem, customComponents: updatedComponents });
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="p-6">
                                                        <div className="space-y-3">
                                                            {comp.fields.map((field, fieldIdx) => (
                                                                <div key={field.id} className="flex gap-4 items-center group/field">
                                                                    <div className="flex-1">
                                                                        <input
                                                                            placeholder="属性名 (如: 额定电压)"
                                                                            className="w-full text-xs font-bold text-gray-500 uppercase tracking-wider bg-gray-50 border border-gray-200 rounded px-3 py-2 focus:border-blue-500 focus:outline-none transition-colors"
                                                                            value={field.key}
                                                                            onChange={(e) => {
                                                                                const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                updatedComponents[compIdx].fields[fieldIdx].key = e.target.value;
                                                                                updateLibraryItem({ ...selectedItem, customComponents: updatedComponents });
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <div className="flex-[2]">
                                                                        <input
                                                                            placeholder="属性值 (如: 24V DC)"
                                                                            className="w-full text-sm font-mono text-gray-800 bg-white border border-gray-200 rounded px-3 py-2 focus:border-blue-500 focus:outline-none transition-colors"
                                                                            value={field.value}
                                                                            onChange={(e) => {
                                                                                const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                updatedComponents[compIdx].fields[fieldIdx].value = e.target.value;
                                                                                updateLibraryItem({ ...selectedItem, customComponents: updatedComponents });
                                                                            }}
                                                                        />
                                                                    </div>
                                                                    <button
                                                                        onClick={() => {
                                                                            const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                            updatedComponents[compIdx].fields = updatedComponents[compIdx].fields.filter(f => f.id !== field.id);
                                                                            updateLibraryItem({ ...selectedItem, customComponents: updatedComponents });
                                                                        }}
                                                                        className="opacity-0 group-hover/field:opacity-100 text-gray-300 hover:text-red-500 transition-all p-2"
                                                                    >
                                                                        <X className="h-4 w-4" />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                        <button
                                                            onClick={() => {
                                                                const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                updatedComponents[compIdx].fields.push({ id: uuidv4(), key: '', value: '' });
                                                                updateLibraryItem({ ...selectedItem, customComponents: updatedComponents });
                                                            }}
                                                            className="mt-4 flex items-center gap-2 text-xs font-bold text-blue-600 hover:text-blue-700 transition-colors uppercase tracking-wider"
                                                        >
                                                            <Plus className="h-3 w-3" /> 添加属性
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}

                                            <button
                                                onClick={() => {
                                                    const newComponent: CustomComponent = {
                                                        id: uuidv4(),
                                                        name: '新组件',
                                                        fields: [{ id: uuidv4(), key: '参数名', value: '参数值' }]
                                                    };
                                                    const updatedComponents = [...(selectedItem.customComponents || []), newComponent];
                                                    updateLibraryItem({ ...selectedItem, customComponents: updatedComponents });
                                                }}
                                                className="w-full py-6 border-2 border-dashed border-gray-200 rounded-xl text-gray-400 font-bold hover:border-blue-500 hover:text-blue-500 hover:bg-blue-50 transition-all flex flex-col items-center gap-2"
                                            >
                                                <Plus className="h-8 w-8" />
                                                <span>添加新自定义组件</span>
                                            </button>
                                        </div>

                                        <div className="p-4 border-t border-gray-100 bg-white flex justify-end">
                                            <button
                                                onClick={() => setShowComponentsModal(false)}
                                                className="px-6 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 font-medium transition-colors shadow-lg hover:shadow-xl transform active:scale-95"
                                            >
                                                完成配置
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-gray-400">
                        <DatabaseIcon />
                        <p className="mt-4 text-lg">请从左侧选择一个产品型号以管理数据</p>
                    </div>
                )}
            </div>
        </div >
    );
};

export default DataCenterPanel;
