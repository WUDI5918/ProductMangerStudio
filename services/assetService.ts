import { initDB } from './db';
import { AssetFolder, Asset, ProductAssetLink, AssetCategory } from '../types';

// ================== Helper Functions ==================

/** Fallback for crypto.randomUUID() */
const generateUUID = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
};

// ================== Folder Operations ==================

export async function getOrCreateFolder(name: string, parentId: string | null = null): Promise<AssetFolder> {
    const db = await initDB();
    const existing = await db.getAllFromIndex('asset_folders', 'by-parent', parentId);
    const found = existing.find(f => f.name === name);
    if (found) return found;

    const id = generateUUID();
    const folder: AssetFolder = {
        id,
        name,
        parentId,
        createdAt: Date.now(),
    };
    await db.add('asset_folders', folder);
    return folder;
}

export async function createFolder(name: string, parentId: string | null = null): Promise<AssetFolder> {
    return getOrCreateFolder(name, parentId);
}

/**
 * Rename a folder
 */
export async function renameFolder(id: string, newName: string): Promise<void> {
    const db = await initDB();
    const folder = await db.get('asset_folders', id);
    if (!folder) throw new Error(`Folder ${id} not found`);
    folder.name = newName;
    await db.put('asset_folders', folder);
}

/**
 * Delete a folder
 * @param deleteContents - If true, delete all assets and subfolders. If false, move them to parent.
 */
export async function deleteFolder(id: string, deleteContents: boolean = false): Promise<void> {
    const db = await initDB();
    const folder = await db.get('asset_folders', id);
    if (!folder) throw new Error(`Folder ${id} not found`);

    if (deleteContents) {
        // Delete all assets in this folder (including their links)
        const assets = await db.getAllFromIndex('assets', 'by-folder', id);
        for (const asset of assets) {
            // First, delete all links to this asset
            const links = await db.getAllFromIndex('product_asset_links', 'by-asset', asset.id);
            for (const link of links) {
                await db.delete('product_asset_links', link.id);
            }
            // Then delete the asset
            await db.delete('assets', asset.id);
        }

        // Delete all subfolders recursively
        const subfolders = await db.getAllFromIndex('asset_folders', 'by-parent', id);
        for (const subfolder of subfolders) {
            await deleteFolder(subfolder.id, true);
        }
    } else {
        // Move assets to parent folder
        const assets = await db.getAllFromIndex('assets', 'by-folder', id);
        for (const asset of assets) {
            asset.folderId = folder.parentId;
            await db.put('assets', asset);
        }

        // Move subfolders to parent
        const subfolders = await db.getAllFromIndex('asset_folders', 'by-parent', id);
        for (const subfolder of subfolders) {
            subfolder.parentId = folder.parentId;
            await db.put('asset_folders', subfolder);
        }
    }

    await db.delete('asset_folders', id);
}

/**
 * Get all folders (flat list)
 */
export async function getAllFolders(): Promise<AssetFolder[]> {
    const db = await initDB();
    return await db.getAll('asset_folders');
}

/**
 * Get folder tree structure
 */
export async function getFolderTree(): Promise<AssetFolder[]> {
    const folders = await getAllFolders();
    return folders;
}

/**
 * Move folder to new parent
 */
export async function moveFolder(folderId: string, newParentId: string | null): Promise<void> {
    const db = await initDB();
    const folder = await db.get('asset_folders', folderId);
    if (!folder) throw new Error(`Folder ${folderId} not found`);

    // Prevent moving folder into itself or its descendants
    if (newParentId === folderId) {
        throw new Error('Cannot move folder into itself');
    }

    folder.parentId = newParentId;
    await db.put('asset_folders', folder);
}

// ================== Asset Operations ==================

/**
 * Upload a new asset
 */
export async function uploadAsset(
    file: File,
    folderId: string | null,
    category?: AssetCategory,
    metadata?: Partial<Asset>
): Promise<Asset> {
    const db = await initDB();

    const assetId = generateUUID();
    const asset: Asset = {
        id: assetId,
        name: file.name,
        folderId,
        ...(category && { category }),
        format: file.name.split('.').pop()?.toLowerCase() || '',
        size: file.size,
        mimeType: file.type,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        ...metadata,
    };

    const assetToStore = {
        ...asset,
        blob: file, // Store File directly (it's a Blob)
    };

    await db.add('assets', assetToStore);
    return asset;
}

/**
 * Get an asset by ID
 */
export async function getAsset(id: string): Promise<Asset | null> {
    const db = await initDB();
    const stored = await db.get('assets', id);
    if (!stored) return null;

    // Convert blob to URL for display
    const { blob, ...asset } = stored;
    return asset;
}

/**
 * Get asset with blob URL for display
 */
export async function getAssetWithURL(id: string): Promise<(Asset & { url: string }) | null> {
    const db = await initDB();
    const stored = await db.get('assets', id);
    if (!stored) return null;

    const { blob, ...asset } = stored;
    return {
        ...asset,
        url: URL.createObjectURL(blob),
    };
}

/**
 * Update asset metadata
 */
export async function updateAsset(id: string, updates: Partial<Asset>): Promise<void> {
    const db = await initDB();
    const stored = await db.get('assets', id);
    if (!stored) throw new Error(`Asset ${id} not found`);

    const updated = {
        ...stored,
        ...updates,
        updatedAt: Date.now(),
    };

    await db.put('assets', updated);
}

/**
 * Delete an asset
 */
export async function deleteAsset(id: string): Promise<void> {
    const db = await initDB();

    // First, delete all links to this asset
    const links = await db.getAllFromIndex('product_asset_links', 'by-asset', id);
    for (const link of links) {
        await db.delete('product_asset_links', link.id);
    }

    await db.delete('assets', id);
}

/**
 * Get all assets in a folder
 */
export async function getAssetsByFolder(folderId: string | null): Promise<Asset[]> {
    const db = await initDB();

    let filtered;
    if (folderId === null) {
        // IndexedDB doesn't reliably query null index values, so we fetch all and filter
        const allAssets = await db.getAll('assets');
        filtered = allAssets.filter(a => a.folderId === null);
    } else {
        // Use index for non-null folder IDs
        filtered = await db.getAllFromIndex('assets', 'by-folder', folderId);
    }

    // Remove blob from returned data
    return filtered.map(({ blob, ...asset }) => asset);
}

/**
 * Search assets by name or tags
 */
export async function searchAssets(query: string, category?: AssetCategory): Promise<Asset[]> {
    const db = await initDB();
    let assets = await db.getAll('assets');

    // Filter by category if provided
    if (category) {
        assets = assets.filter(a => a.category === category);
    }

    // Search by name or tags
    const lowerQuery = query.toLowerCase();
    const filtered = assets.filter(asset => {
        const nameMatch = asset.name.toLowerCase().includes(lowerQuery);
        const tagMatch = asset.tags?.some(tag => tag.toLowerCase().includes(lowerQuery));
        return nameMatch || tagMatch;
    });

    // Remove blob from returned data
    return filtered.map(({ blob, ...asset }) => asset);
}

/**
 * Move asset to different folder
 */
export async function moveAsset(assetId: string, newFolderId: string | null): Promise<void> {
    const db = await initDB();
    const asset = await db.get('assets', assetId);
    if (!asset) throw new Error(`Asset ${assetId} not found`);

    asset.folderId = newFolderId;
    asset.updatedAt = Date.now();
    await db.put('assets', asset);
}

/**
 * Get all assets (without blobs)
 */
export async function getAllAssets(): Promise<Asset[]> {
    const db = await initDB();
    const stored = await db.getAll('assets');
    return stored.map(({ blob, ...asset }) => asset);
}

// ================== Product-Asset Link Operations ==================

/**
 * Link an asset to a product
 */
export async function linkAssetToProduct(
    productId: string,
    assetId: string,
    displayCategory?: AssetCategory,
    sortOrder?: number
): Promise<ProductAssetLink> {
    const db = await initDB();

    const linkId = generateUUID();
    const link: ProductAssetLink = {
        id: linkId,
        productId,
        assetId,
        ...(displayCategory && { displayCategory }),
        linkedAt: Date.now(),
        sortOrder,
    };

    await db.add('product_asset_links', link);
    return link;
}

/**
 * Unlink an asset from a product
 */
export async function unlinkAssetFromProduct(linkId: string): Promise<void> {
    const db = await initDB();
    await db.delete('product_asset_links', linkId);
}

/**
 * Get all assets linked to a product
 * @param category - Optional filter by display category
 */
export async function getProductAssets(
    productId: string,
    category?: AssetCategory
): Promise<(Asset & { linkId: string; sortOrder?: number })[]> {
    const db = await initDB();
    const links = await db.getAllFromIndex('product_asset_links', 'by-product', productId);

    // Filter by category if provided
    const filteredLinks = category
        ? links.filter(link => link.displayCategory === category)
        : links;

    // Fetch actual assets
    const assets = await Promise.all(
        filteredLinks.map(async link => {
            const stored = await db.get('assets', link.assetId);
            if (!stored) return null;
            const { blob, ...asset } = stored;
            return {
                ...asset,
                linkId: link.id,
                sortOrder: link.sortOrder,
                category: link.displayCategory,
            };
        })
    );

    return assets.filter((a): a is NonNullable<typeof a> => a !== null);
}

/**
 * Get all assets linked to a product with URLs
 */
export async function getProductAssetsWithURLs(
    productId: string,
    category?: AssetCategory
): Promise<(Asset & { linkId: string; sortOrder?: number; url: string })[]> {
    const db = await initDB();
    const links = await db.getAllFromIndex('product_asset_links', 'by-product', productId);

    // Filter by category if provided
    const filteredLinks = category
        ? links.filter(link => link.displayCategory === category)
        : links;

    // Fetch actual assets with URLs
    const assets = await Promise.all(
        filteredLinks.map(async link => {
            const stored = await db.get('assets', link.assetId);
            if (!stored) return null;
            const { blob, ...asset } = stored;
            return {
                ...asset,
                linkId: link.id,
                sortOrder: link.sortOrder,
                url: URL.createObjectURL(blob),
                category: link.displayCategory,
            };
        })
    );

    return assets.filter((a): a is NonNullable<typeof a> => a !== null);
}

/**
 * Get usage counts for all assets (batch operation)
 * Returns a map of assetId -> count
 */
export async function getAllAssetUsageCounts(): Promise<Map<string, number>> {
    const db = await initDB();
    const allLinks = await db.getAll('product_asset_links');

    const counts = new Map<string, number>();
    for (const link of allLinks) {
        counts.set(link.assetId, (counts.get(link.assetId) || 0) + 1);
    }
    return counts;
}

/**
 * Get usage statistics for an asset
 * Returns list of products using this asset
 */
export async function getAssetUsage(assetId: string): Promise<{ productId: string; linkId: string }[]> {
    const db = await initDB();
    const links = await db.getAllFromIndex('product_asset_links', 'by-asset', assetId);
    return links.map(link => ({
        productId: link.productId,
        linkId: link.id,
    }));
}

/**
 * Get all links for an asset with full details
 */
export async function getAssetLinks(assetId: string): Promise<{ productId: string; linkType: string; createdAt: string }[]> {
    const db = await initDB();
    const links = await db.getAllFromIndex('product_asset_links', 'by-asset', assetId);
    return links.map(link => ({
        productId: link.productId,
        linkType: link.displayCategory || 'attachment',
        createdAt: new Date(link.linkedAt).toISOString(),
    }));
}

/**
 * Unlink an asset from a product by productId and assetId
 */
export async function unlinkByProductAndAsset(productId: string, assetId: string): Promise<void> {
    const db = await initDB();
    const links = await db.getAllFromIndex('product_asset_links', 'by-product', productId);
    const link = links.find(l => l.assetId === assetId);
    if (link) {
        await db.delete('product_asset_links', link.id);
    }
}

/**
 * Update link sort order
 */
export async function updateLinkSortOrder(linkId: string, sortOrder: number): Promise<void> {
    const db = await initDB();
    const link = await db.get('product_asset_links', linkId);
    if (!link) throw new Error(`Link ${linkId} not found`);

    link.sortOrder = sortOrder;
    await db.put('product_asset_links', link);
}

/**
 * Update link display category
 */
export async function updateLinkCategory(linkId: string, category: AssetCategory): Promise<void> {
    const db = await initDB();
    const link = await db.get('product_asset_links', linkId);
    if (!link) throw new Error(`Link ${linkId} not found`);

    link.displayCategory = category;
    await db.put('product_asset_links', link);
}
