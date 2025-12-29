import React, { createContext, useContext, useState, useEffect } from 'react';
import { ProductData, ProductFile } from '../types';

interface DataContextType {
    productData: ProductData[];
    getFiles: (libraryItemId: string) => ProductFile[];
    addFile: (libraryItemId: string, file: ProductFile) => void;
    removeFile: (libraryItemId: string, fileId: string) => void;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [productData, setProductData] = useState<ProductData[]>(() => {
        const saved = localStorage.getItem('productData');
        return saved ? JSON.parse(saved) : [];
    });

    useEffect(() => {
        // Persist to localStorage for now (Note: Data URLs can be large, IDB is better but this is quick start)
        // We might hit quotas with 3D models.
        try {
            localStorage.setItem('productData', JSON.stringify(productData));
        } catch (e) {
            console.error("Storage quota exceeded", e);
        }
    }, [productData]);

    const getFiles = (libraryItemId: string) => {
        return productData.find(d => d.libraryItemId === libraryItemId)?.files || [];
    };

    const addFile = (libraryItemId: string, file: ProductFile) => {
        setProductData(prev => {
            const existing = prev.find(d => d.libraryItemId === libraryItemId);
            if (existing) {
                return prev.map(d =>
                    d.libraryItemId === libraryItemId
                        ? { ...d, files: [...d.files, file] }
                        : d
                );
            } else {
                return [...prev, { libraryItemId, files: [file] }];
            }
        });
    };

    const removeFile = (libraryItemId: string, fileId: string) => {
        setProductData(prev =>
            prev.map(d =>
                d.libraryItemId === libraryItemId
                    ? { ...d, files: d.files.filter(f => f.id !== fileId) }
                    : d
            )
        );
    };

    return (
        <DataContext.Provider value={{ productData, getFiles, addFile, removeFile }}>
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
