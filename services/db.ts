import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { ProductFile, LibraryItem, CustomComponentTemplate, AssetFolder, Asset, ProductAssetLink } from '../types';

interface ProductDB extends DBSchema {
    files: {
        key: string;
        value: ProductFile & { libraryItemId: string; blob: Blob };
        indexes: { 'by-library-item': string };
    };
    library: {
        key: string;
        value: LibraryItem;
    };
    templates: {
        key: string;
        value: CustomComponentTemplate;
    };
    prefs: {
        key: string;
        value: any;
    };
    datasets: {
        key: string;
        value: LibraryItem & { createdAt: string };
    };
    // ===== Asset Library Tables =====
    asset_folders: {
        key: string;
        value: AssetFolder;
        indexes: { 'by-parent': string | null; 'by-name': string };
    };
    assets: {
        key: string;
        value: Asset & { blob: Blob };
        indexes: { 'by-folder': string | null; 'by-category': string; 'by-name': string };
    };
    product_asset_links: {
        key: string;
        value: ProductAssetLink;
        indexes: { 'by-product': string; 'by-asset': string };
    };
}

const DB_NAME = 'ProductManagerDB';
const DB_VERSION = 8; // Upgraded for Asset Library

let dbPromise: Promise<IDBPDatabase<ProductDB>>;

export const initDB = () => {
    if (!dbPromise) {
        dbPromise = openDB<ProductDB>(DB_NAME, DB_VERSION, {
            upgrade(db, oldVersion, newVersion, transaction) {
                // Ensure 'files' store exists
                if (!db.objectStoreNames.contains('files')) {
                    const fileStore = db.createObjectStore('files', { keyPath: 'id' });
                    fileStore.createIndex('by-library-item', 'libraryItemId');
                }

                // Ensure 'library' store exists
                if (!db.objectStoreNames.contains('library')) {
                    db.createObjectStore('library', { keyPath: 'id' });
                }

                // Ensure 'templates' store exists
                if (!db.objectStoreNames.contains('templates')) {
                    db.createObjectStore('templates', { keyPath: 'id' });
                }

                // Ensure 'prefs' store exists
                if (!db.objectStoreNames.contains('prefs')) {
                    db.createObjectStore('prefs');
                }

                // Ensure 'datasets' store exists
                if (!db.objectStoreNames.contains('datasets')) {
                    db.createObjectStore('datasets', { keyPath: 'id' });
                }

                // ===== Asset Library Stores =====
                // Asset Folders
                if (!db.objectStoreNames.contains('asset_folders')) {
                    const folderStore = db.createObjectStore('asset_folders', { keyPath: 'id' });
                    folderStore.createIndex('by-parent', 'parentId');
                    folderStore.createIndex('by-name', 'name');
                }

                // Assets
                if (!db.objectStoreNames.contains('assets')) {
                    const assetStore = db.createObjectStore('assets', { keyPath: 'id' });
                    assetStore.createIndex('by-folder', 'folderId');
                    assetStore.createIndex('by-category', 'category');
                    assetStore.createIndex('by-name', 'name');
                }

                // Product-Asset Links
                if (!db.objectStoreNames.contains('product_asset_links')) {
                    const linkStore = db.createObjectStore('product_asset_links', { keyPath: 'id' });
                    linkStore.createIndex('by-product', 'productId');
                    linkStore.createIndex('by-asset', 'assetId');
                }
            },
        });
    }
    return dbPromise;
};


// Helper: Convert DataURL to Blob
const dataURLToBlob = (dataURL: string): Blob => {
    const arr = dataURL.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || '';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
};

// Helper: Blob to ObjectURL
// Note: caller is responsible for revoking if needed, or we rely on React lifecycle to ignore it (browser cleans up on refresh)
// But ideally we should return a blobURL that is managed.
// actually, for this scope, creating a new URL each fetch is okay as long as we don't leak endlessly in SPA navigation.
// React components should fetch -> setUrl -> revoke on unmount.

export const dbService = {
    async addFile(libraryItemId: string, file: ProductFile): Promise<void> {
        const db = await initDB();
        // Convert url (DataURL) to Blob for storage
        const blob = dataURLToBlob(file.url);
        const fileToStore = {
            ...file,
            url: '', // Clear DataURL to save space, we store Blob
            libraryItemId,
            blob,
        };
        await db.put('files', fileToStore);
    },

    async getFiles(libraryItemId: string): Promise<ProductFile[]> {
        const db = await initDB();
        const storedFiles = await db.getAllFromIndex('files', 'by-library-item', libraryItemId);

        // Convert Blobs back to ObjectURLs for display
        return storedFiles.map(f => ({
            id: f.id,
            name: f.name,
            category: f.category,
            url: URL.createObjectURL(f.blob),
            format: f.format,
            size: f.size,
            uploadDate: f.uploadDate,
            customLabel: f.customLabel
        }));
    },

    async removeFile(fileId: string): Promise<void> {
        const db = await initDB();
        await db.delete('files', fileId);
    },

    async updateFileCategory(fileId: string, newCategory: string): Promise<void> {
        const db = await initDB();
        const file = await db.get('files', fileId);
        if (file) {
            file.category = newCategory;
            await db.put('files', file);
        }
    },

    // --- Library Items ---
    async getLibraryItems(): Promise<LibraryItem[]> {
        const db = await initDB();
        return await db.getAll('library');
    },

    async addLibraryItem(item: LibraryItem): Promise<void> {
        const db = await initDB();
        await db.put('library', item);
    },

    async addMultipleLibraryItems(items: LibraryItem[]): Promise<void> {
        const db = await initDB();
        const tx = db.transaction('library', 'readwrite');
        const store = tx.objectStore('library');
        await Promise.all([
            ...items.map(item => store.put(item)),
            tx.done,
        ]);
    },

    async updateLibraryItem(item: LibraryItem): Promise<void> {
        const db = await initDB();
        await db.put('library', item);
    },

    async deleteLibraryItem(id: string): Promise<void> {
        const db = await initDB();
        await db.delete('library', id);
    },

    // --- Templates ---
    async getTemplates(): Promise<CustomComponentTemplate[]> {
        const db = await initDB();
        return await db.getAll('templates');
    },

    async addTemplate(template: CustomComponentTemplate): Promise<void> {
        const db = await initDB();
        await db.put('templates', template);
    },

    async updateTemplate(template: CustomComponentTemplate): Promise<void> {
        const db = await initDB();
        await db.put('templates', template);
    },

    async deleteTemplate(id: string): Promise<void> {
        const db = await initDB();
        await db.delete('templates', id);
    },

    // --- Preferences (UI State, Drafts, etc.) ---
    async getPref<T>(key: string, defaultValue: T): Promise<T> {
        const db = await initDB();
        const val = await db.get('prefs', key);
        return val !== undefined ? val : defaultValue;
    },

    async setPref(key: string, value: any): Promise<void> {
        const db = await initDB();
        await db.put('prefs', value, key);
    },

    // --- Datasets (Data Center) ---
    async getDatasets(): Promise<(LibraryItem & { createdAt: string })[]> {
        const db = await initDB();
        return await db.getAll('datasets');
    },

    async addDataset(dataset: LibraryItem & { createdAt: string }): Promise<void> {
        const db = await initDB();
        await db.put('datasets', dataset);
    },

    async deleteDataset(id: string): Promise<void> {
        const db = await initDB();
        const tx = db.transaction(['datasets', 'files'], 'readwrite');
        await tx.objectStore('datasets').delete(id);

        // When deleting from Data Center, also clear associated files
        const fileStore = tx.objectStore('files');
        const index = fileStore.index('by-library-item');
        let cursor = await index.openCursor(id);
        while (cursor) {
            await cursor.delete();
            cursor = await cursor.continue();
        }
        await tx.done;
    }
};
