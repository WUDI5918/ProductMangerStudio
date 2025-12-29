import React, { createContext, useContext, useCallback } from 'react';
import { ProductFile } from '../types';
import { dbService } from '../services/db.ts';

interface DataContextType {
    getFiles: (libraryItemId: string) => Promise<ProductFile[]>;
    addFile: (libraryItemId: string, file: ProductFile) => Promise<void>;
    removeFile: (libraryItemId: string, fileId: string) => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    // We don't hold global state for all files anymore to avoid memory issues.
    // Component requests files for a specific product.

    const getFiles = useCallback(async (libraryItemId: string) => {
        return await dbService.getFiles(libraryItemId);
    }, []);

    const addFile = useCallback(async (libraryItemId: string, file: ProductFile) => {
        await dbService.addFile(libraryItemId, file);
    }, []);

    const removeFile = useCallback(async (libraryItemId: string, fileId: string) => {
        await dbService.removeFile(fileId);
    }, []);

    return (
        <DataContext.Provider value={{ getFiles, addFile, removeFile }}>
            {children}
        </DataContext.Provider>
    );
};

export const useData = () => {
    const context = useContext(DataContext);
    if (context === undefined) {
        throw new Error('useData must be used within a DataProvider');
    }
    return context;
};
