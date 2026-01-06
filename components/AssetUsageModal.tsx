import React, { useState, useEffect } from 'react';
import { X, Link2, ExternalLink, Unlink, Package, Loader2 } from 'lucide-react';
import * as assetService from '../services/assetService';
import { dbService } from '../services/db';
import { useNavigation } from '../context/NavigationContext';

interface LinkedProduct {
    id: string;
    name: string;
    linkType: string;
    linkedAt: string;
}

interface AssetUsageModalProps {
    isOpen: boolean;
    onClose: () => void;
    assetId: string;
    assetName: string;
    onUnlink?: () => void; // Callback to refresh after unlink
}

export default function AssetUsageModal({ isOpen, onClose, assetId, assetName, onUnlink }: AssetUsageModalProps) {
    const [linkedProducts, setLinkedProducts] = useState<LinkedProduct[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const { navigateToAsset } = useNavigation();

    useEffect(() => {
        if (isOpen && assetId) {
            loadLinkedProducts();
        }
    }, [isOpen, assetId]);

    const loadLinkedProducts = async () => {
        setIsLoading(true);
        try {
            // Get all links for this asset
            const links = await assetService.getAssetLinks(assetId);

            // Get all datasets to find product details
            const datasets = await dbService.getDatasets();

            // Match products with links
            const products: LinkedProduct[] = [];
            for (const link of links) {
                const dataset = datasets.find(d => d.id === link.productId);
                if (dataset) {
                    products.push({
                        id: link.productId,
                        name: dataset.generatedName || dataset.id,
                        linkType: link.linkType,
                        linkedAt: link.createdAt
                    });
                }
            }
            setLinkedProducts(products);
        } catch (error) {
            console.error('Failed to load linked products:', error);
        } finally {
            setIsLoading(false);
        }
    };

    const handleUnlink = async (productId: string) => {
        try {
            await assetService.unlinkByProductAndAsset(productId, assetId);
            setLinkedProducts(prev => prev.filter(p => p.id !== productId));
            onUnlink?.();
        } catch (error) {
            console.error('Failed to unlink:', error);
        }
    };

    const handleNavigateToProduct = (productId: string) => {
        // Navigate to Data Center and select this product
        // For now, just close the modal - full navigation can be added later
        onClose();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden"
                onClick={e => e.stopPropagation()}
            >
                {/* Header */}
                <div className="bg-gradient-to-r from-green-500 to-emerald-600 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-white">
                        <div className="p-2 bg-white/20 rounded-lg">
                            <Link2 size={20} />
                        </div>
                        <div>
                            <h3 className="font-bold text-lg">资产引用详情</h3>
                            <p className="text-white/80 text-sm truncate max-w-[200px]">{assetName}</p>
                        </div>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 hover:bg-white/20 rounded-lg transition-colors"
                    >
                        <X size={20} className="text-white" />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 max-h-[400px] overflow-y-auto">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                            <Loader2 className="h-8 w-8 animate-spin mb-3" />
                            <p className="text-sm">加载中...</p>
                        </div>
                    ) : linkedProducts.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                            <Package className="h-12 w-12 mb-3 opacity-50" />
                            <p className="font-medium">暂无关联的产品</p>
                            <p className="text-sm mt-1">此资产尚未被任何产品引用</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <p className="text-sm text-gray-500 mb-4">
                                此资产被 <span className="font-bold text-green-600">{linkedProducts.length}</span> 个产品引用
                            </p>
                            {linkedProducts.map(product => (
                                <div
                                    key={product.id}
                                    className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100 hover:border-green-200 hover:bg-green-50/30 transition-colors group"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2 bg-white rounded-lg shadow-sm border border-gray-100 group-hover:border-green-200 transition-colors">
                                            <Package size={18} className="text-gray-400 group-hover:text-green-500 transition-colors" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-medium text-gray-800 truncate">{product.name}</p>
                                            <p className="text-xs text-gray-400">
                                                {product.linkType === 'attachment' ? '附件' : product.linkType} · {new Date(product.linkedAt).toLocaleDateString()}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            onClick={() => handleNavigateToProduct(product.id)}
                                            className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-colors"
                                            title="跳转到产品"
                                        >
                                            <ExternalLink size={16} />
                                        </button>
                                        <button
                                            onClick={() => handleUnlink(product.id)}
                                            className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                            title="取消关联"
                                        >
                                            <Unlink size={16} />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end">
                    <button
                        onClick={onClose}
                        className="px-5 py-2 text-gray-600 hover:text-gray-800 font-medium rounded-lg hover:bg-gray-100 transition-colors"
                    >
                        关闭
                    </button>
                </div>
            </div>
        </div>
    );
}
