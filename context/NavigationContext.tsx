import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

interface NavigationContextType {
    // Navigate to asset library and highlight specific asset
    navigateToAsset: (assetId: string) => void;
    // The asset ID to highlight (consumed by AssetLibraryPanel)
    highlightAssetId: string | null;
    // Clear the highlight after it's been handled
    clearHighlight: () => void;

    // Navigate to data center and highlight specific product
    navigateToProduct: (productId: string) => void;
    // The product ID to highlight (consumed by DataCenterPanel)
    highlightProductId: string | null;
    // Clear the product highlight after it's been handled
    clearProductHighlight: () => void;

    // Active view setter (to be connected from App)
    setActiveView: ((view: 'naming' | 'library' | 'datacenter' | 'asset-library') => void) | null;
    registerSetActiveView: (setter: (view: 'naming' | 'library' | 'datacenter' | 'asset-library') => void) => void;
}

const NavigationContext = createContext<NavigationContextType | null>(null);

export function NavigationProvider({ children }: { children: ReactNode }) {
    const [highlightAssetId, setHighlightAssetId] = useState<string | null>(null);
    const [highlightProductId, setHighlightProductId] = useState<string | null>(null);
    const [setActiveViewFn, setSetActiveViewFn] = useState<((view: 'naming' | 'library' | 'datacenter' | 'asset-library') => void) | null>(null);

    const registerSetActiveView = useCallback((setter: (view: 'naming' | 'library' | 'datacenter' | 'asset-library') => void) => {
        setSetActiveViewFn(() => setter);
    }, []);

    const navigateToAsset = useCallback((assetId: string) => {
        setHighlightAssetId(assetId);
        if (setActiveViewFn) {
            setActiveViewFn('asset-library');
        }
    }, [setActiveViewFn]);

    const clearHighlight = useCallback(() => {
        setHighlightAssetId(null);
    }, []);

    const navigateToProduct = useCallback((productId: string) => {
        setHighlightProductId(productId);
        if (setActiveViewFn) {
            setActiveViewFn('datacenter');
        }
    }, [setActiveViewFn]);

    const clearProductHighlight = useCallback(() => {
        setHighlightProductId(null);
    }, []);

    return (
        <NavigationContext.Provider value={{
            navigateToAsset,
            highlightAssetId,
            clearHighlight,
            navigateToProduct,
            highlightProductId,
            clearProductHighlight,
            setActiveView: setActiveViewFn,
            registerSetActiveView
        }}>
            {children}
        </NavigationContext.Provider>
    );
}

export function useNavigation() {
    const context = useContext(NavigationContext);
    if (!context) {
        throw new Error('useNavigation must be used within NavigationProvider');
    }
    return context;
}
