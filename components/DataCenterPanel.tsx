import React, { useState, useMemo, useEffect } from 'react';
import { useData } from '../context/DataContext.tsx';
import { LibraryItem, ProductFile, FileCategory } from '../types.ts';
import { FileText, Image, Box, Paperclip, Upload, Trash2, Eye, Search } from 'lucide-react';
import ThreeDViewer from './ThreeDViewer.tsx';
import { DatabaseIcon } from './Icons.tsx';

interface DataCenterPanelProps {
    items: LibraryItem[];
}

const TABS: { id: FileCategory; label: string; icon: React.ElementType }[] = [
    { id: 'manual', label: '产品手册', icon: FileText },
    { id: 'guide', label: '指导手册', icon: FileText },
    { id: '2d', label: '2D图纸', icon: Image },
    { id: '3d', label: '3D图纸', icon: Box },
    { id: 'attachment', label: '其他附件', icon: Paperclip },
];

const DataCenterPanel: React.FC<DataCenterPanelProps> = ({ items }) => {
    const { getFiles, addFile, removeFile } = useData();
    const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
        return localStorage.getItem('dc_selectedItemId') || null;
    });
    const [activeTab, setActiveTab] = useState<FileCategory>(() => {
        return (localStorage.getItem('dc_activeTab') as FileCategory) || 'manual';
    });
    const [searchTerm, setSearchTerm] = useState(() => {
        return localStorage.getItem('dc_searchTerm') || '';
    });
    const [previewFile, setPreviewFile] = useState<ProductFile | null>(null);
    const [files, setFiles] = useState<ProductFile[]>([]);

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
        localStorage.setItem('dc_searchTerm', searchTerm);
    }, [searchTerm]);

    // Fetch files when item selected
    React.useEffect(() => {
        if (selectedItemId) {
            getFiles(selectedItemId).then(setFiles);
        } else {
            setFiles([]);
        }
    }, [selectedItemId, getFiles]);

    const selectedItem = useMemo(() => items.find(i => i.id === selectedItemId), [items, selectedItemId]);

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

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!selectedItemId || !e.target.files?.[0]) return;
        const file = e.target.files[0];

        const reader = new FileReader();
        reader.onload = async (event) => {
            const result = event.target?.result as string;
            const newFile: ProductFile = {
                id: Date.now().toString(),
                name: file.name,
                category: activeTab,
                url: result,
                format: file.name.split('.').pop()?.toLowerCase() || '',
                size: file.size,
                uploadDate: new Date().toISOString(),
            };

            // Optimistic update
            setFiles(prev => [...prev, newFile]);

            await addFile(selectedItemId, newFile);
            // Refresh to ensure sync/URLs are correct (DB logic converts Blob to ObjectURL)
            // Actually, addFile in DB doesn't return the ObjectURL version immediately unless we reload.
            // Our DB service stores Blob, getFiles converts to ObjectURL.
            // So we should re-fetch or construct ObjectURL here for immediate display if desired.
            // The reader result IS a DataURL, which works fine for immediate display.
            // But next time we fetch we get ObjectURL. Both work in <img> src.
        };
        reader.readAsDataURL(file);
        e.target.value = ''; // Reset input
    };

    // Helper to handle remove
    const handleRemove = async (fileId: string) => {
        if (!selectedItemId) return;
        setFiles(prev => prev.filter(f => f.id !== fileId));
        await removeFile(selectedItemId, fileId);
    };

    const renderFilePreview = (file: ProductFile) => {
        if (file.category === '3d') {
            return (
                <div className="h-96 w-full border rounded-lg bg-gray-100 relative">
                    <ThreeDViewer url={file.url} />
                </div>
            );
        }
        if (file.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(file.format)) {
            return <img src={file.url} alt={file.name} className="max-h-96 max-w-full object-contain mx-auto" />;
        }
        if (file.format === 'pdf') {
            return <iframe src={file.url} className="w-full h-96 border rounded" title={file.name}></iframe>;
        }

        return (
            <div className="flex flex-col items-center justify-center h-64 bg-gray-50 text-gray-500">
                <p>暂不支持该格式在线预览</p>
                <a href={file.url} download={file.name} className="mt-4 text-blue-500 hover:underline">下载文件查看</a>
            </div>
        );
    };

    return (
        <div className="flex h-full bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            {/* Sidebar List */}
            <div className="w-80 border-r border-gray-200 flex flex-col bg-gray-50">
                <div className="p-4 border-b border-gray-200 bg-white">
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="搜索产品型号..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 border rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                        />
                    </div>
                </div>
                <div className="flex-grow overflow-y-auto">
                    {filteredItems.map(item => (
                        <button
                            key={item.id}
                            onClick={() => { setSelectedItemId(item.id); setPreviewFile(null); }}
                            className={`w-full text-left p-4 border-b border-gray-100 hover:bg-white transition-colors ${selectedItemId === item.id ? 'bg-white border-l-4 border-l-orange-500 shadow-sm' : 'border-l-4 border-l-transparent'
                                }`}
                        >
                            <div className="font-medium text-gray-900 truncate">{item.generatedName}</div>
                            <div className="text-xs text-gray-500 mt-1">{item.productName}</div>
                        </button>
                    ))}
                    {filteredItems.length === 0 && (
                        <div className="p-8 text-center text-gray-400 text-sm">无匹配项</div>
                    )}
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-grow flex flex-col h-full overflow-hidden">
                {selectedItem ? (
                    <>
                        <div className="p-6 border-b border-gray-200 bg-white shadow-sm z-10">
                            <h2 className="text-2xl font-bold text-gray-800">{selectedItem.generatedName}</h2>
                            <p className="text-gray-500 text-sm mt-1">{selectedItem.productName} | {selectedItem.brand}</p>
                        </div>

                        {/* Tabs */}
                        <div className="flex border-b border-gray-200 bg-gray-50 px-6">
                            {TABS.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => { setActiveTab(tab.id); setPreviewFile(null); }}
                                    className={`flex items-center gap-2 px-6 py-3 border-b-2 text-sm font-medium transition-colors ${activeTab === tab.id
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
                            {/* Upload Section */}
                            <div className="mb-6 flex justify-between items-center">
                                <h3 className="text-lg font-semibold text-gray-800">{TABS.find(t => t.id === activeTab)?.label}列表</h3>
                                <label className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-md hover:bg-orange-600 cursor-pointer transition-colors shadow-sm">
                                    <Upload className="h-4 w-4" />
                                    <span>上传文件</span>
                                    <input
                                        type="file"
                                        className="hidden"
                                        onChange={handleFileUpload}
                                        accept={((): string => {
                                            if (activeTab === '3d') return '.glb,.gltf';
                                            if (activeTab === '2d') return '.png,.jpg,.svg,.dwg,.dxf,.pdf';
                                            return '*';
                                        })()}
                                    />
                                </label>
                            </div>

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
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-gray-400">
                        <DatabaseIcon /> {/* Placeholder or reuse another icon */}
                        <p className="mt-4 text-lg">请从左侧选择一个产品型号以管理数据</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default DataCenterPanel;
