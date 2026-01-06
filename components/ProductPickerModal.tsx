import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, Package, Check, Loader2, FileText, Image, Box, Table2, Paperclip, FolderOpen, Folder } from 'lucide-react';
import { dbService } from '../services/db';
import { LibraryItem, FileCategory } from '../types';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { TabIconMap } from './IconRegistry';

// File category tabs definition
const FILE_TABS: { id: FileCategory; label: string; icon: React.ComponentType<{ className?: string; size?: number }> }[] = [
    { id: 'manual', label: '产品手册', icon: FileText },
    { id: 'guide', label: '指导手册', icon: FileText },
    { id: '2d', label: '2D图纸', icon: Image },
    { id: '3d', label: '3D图纸', icon: Box },
    { id: 'bom', label: '产品BOM', icon: Table2 },
    { id: 'attachment', label: '其他附件', icon: Paperclip },
];

interface ProductPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (productId: string, productName: string, category: FileCategory) => void;
    title?: string;
    description?: string;
    showCategoryPicker?: boolean; // New prop to enable category selection
}

export default function ProductPickerModal({
    isOpen,
    onClose,
    onSelect,
    title = '选择产品',
    description = '选择要关联的目标产品',
    showCategoryPicker = true
}: ProductPickerModalProps) {
    const [products, setProducts] = useState<(LibraryItem & { createdAt: string })[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<FileCategory>('attachment');

    useEffect(() => {
        if (isOpen) {
            setIsLoading(true);
            setSelectedId(null);
            setSelectedCategory('attachment');
            setSearchQuery('');
            dbService.getDatasets().then(datasets => {
                setProducts(datasets.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
                setIsLoading(false);
            });
        }
    }, [isOpen]);

    const filteredProducts = useMemo(() => {
        if (!searchQuery) return products;
        const query = searchQuery.toLowerCase();
        return products.filter(p =>
            p.generatedName.toLowerCase().includes(query) ||
            p.productName.toLowerCase().includes(query) ||
            (p.partNumber?.toLowerCase().includes(query))
        );
    }, [products, searchQuery]);

    const handleConfirm = () => {
        if (selectedId) {
            const product = products.find(p => p.id === selectedId);
            if (product) {
                onSelect(selectedId, product.generatedName, selectedCategory);
            }
        }
    };

    useModalScrollLock(isOpen);

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div className="fixed inset-0 bg-black/60 z-[100]" onClick={onClose} />

            {/* Modal */}
            <div className="fixed inset-0 z-[101] flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                        <div>
                            <h2 className="text-lg font-bold text-gray-900">{title}</h2>
                            <p className="text-sm text-gray-500 mt-0.5">{description}</p>
                        </div>
                        <button
                            onClick={onClose}
                            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                        >
                            <X size={20} />
                        </button>
                    </div>

                    {/* Search */}
                    <div className="px-6 py-3 border-b border-gray-100">
                        <div className="relative">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                placeholder="搜索产品名称或型号..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                                autoFocus
                            />
                        </div>
                    </div>

                    {/* Product List */}
                    <div className="flex-1 overflow-y-auto px-3 py-2 min-h-[200px]">
                        {isLoading ? (
                            <div className="flex items-center justify-center py-12">
                                <Loader2 size={24} className="text-blue-500 animate-spin" />
                            </div>
                        ) : filteredProducts.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                                <Package size={40} strokeWidth={1.5} className="mb-3 text-gray-300" />
                                <p className="font-medium">
                                    {searchQuery ? '未找到匹配的产品' : '暂无产品数据'}
                                </p>
                                <p className="text-sm mt-1">
                                    {searchQuery ? '请尝试其他关键词' : '请先在数据中心添加产品'}
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-1">
                                {filteredProducts.map(product => (
                                    <button
                                        key={product.id}
                                        onClick={() => setSelectedId(product.id)}
                                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${selectedId === product.id
                                            ? 'bg-blue-50 ring-2 ring-blue-500'
                                            : 'hover:bg-gray-50'
                                            }`}
                                    >
                                        {/* Checkbox */}
                                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${selectedId === product.id
                                            ? 'bg-blue-500 border-blue-500'
                                            : 'border-gray-300'
                                            }`}>
                                            {selectedId === product.id && <Check size={12} className="text-white" />}
                                        </div>

                                        {/* Product Info */}
                                        <div className="flex-1 min-w-0">
                                            <div className="font-medium text-gray-900 truncate">
                                                {product.generatedName}
                                            </div>
                                            <div className="text-xs text-gray-500 truncate mt-0.5">
                                                {product.productName}
                                                {product.partNumber && ` • ${product.partNumber}`}
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Category Selection */}
                    {showCategoryPicker && selectedId && (
                        <div className="px-6 py-4 border-t border-gray-100 bg-gradient-to-b from-gray-50/50 to-white">
                            <div className="flex items-center gap-2 mb-3">
                                <FolderOpen size={16} className="text-gray-500" />
                                <span className="text-sm font-medium text-gray-700">选择关联位置</span>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                                {(() => {
                                    // Merge default tabs with custom tabs from the selected product
                                    const selectedProduct = products.find(p => p.id === selectedId);
                                    const customTabs = (selectedProduct?.customFileTabs || []).map(t => ({
                                        id: t.label as FileCategory,
                                        label: t.label,
                                        icon: t.icon ? (TabIconMap[t.icon] || Folder) : Folder
                                    }));
                                    const mergedTabs = [...FILE_TABS, ...customTabs];

                                    return mergedTabs.map(tab => {
                                        const Icon = tab.icon;
                                        const isSelected = selectedCategory === tab.id;
                                        return (
                                            <button
                                                key={tab.id}
                                                onClick={() => setSelectedCategory(tab.id)}
                                                className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${isSelected
                                                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-200'
                                                    : 'bg-white border border-gray-200 text-gray-600 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600'
                                                    }`}
                                            >
                                                <Icon size={14} className={isSelected ? 'text-blue-200' : 'text-gray-400'} />
                                                <span className="truncate">{tab.label}</span>
                                            </button>
                                        );
                                    });
                                })()}
                            </div>
                        </div>
                    )}

                    {/* Footer */}
                    <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50/50">
                        <button
                            onClick={onClose}
                            className="px-4 py-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg text-sm font-medium transition-colors"
                        >
                            取消
                        </button>
                        <button
                            onClick={handleConfirm}
                            disabled={!selectedId}
                            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${selectedId
                                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm hover:shadow-md'
                                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                                }`}
                        >
                            确认关联
                        </button>
                    </div>
                </div >
            </div >
        </>
    );
}
