import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { ProductFile } from '../types';

interface ProductDB extends DBSchema {
    files: {
        key: string;
        value: ProductFile & { libraryItemId: string; blob: Blob };
        indexes: { 'by-library-item': string };
    };
}

const DB_NAME = 'ProductManagerDB';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<ProductDB>>;

export const initDB = () => {
    if (!dbPromise) {
        dbPromise = openDB<ProductDB>(DB_NAME, DB_VERSION, {
            upgrade(db) {
                const fileStore = db.createObjectStore('files', { keyPath: 'id' });
                fileStore.createIndex('by-library-item', 'libraryItemId');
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
    }
};
