import React from 'react';
import AssetLibraryPanel from './AssetLibraryPanel';
import { Asset } from '../types';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface AssetPickerModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (asset: Asset) => void;
}

export default function AssetPickerModal({ isOpen, onClose, onSelect }: AssetPickerModalProps) {
    useModalScrollLock(isOpen);

    if (!isOpen) return null;

    return (
        <>
            {/* Backdrop */}
            <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40" onClick={onClose} />

            {/* Panel - pickerMode handles the fixed positioning and z-index (z-50) */}
            <AssetLibraryPanel
                pickerMode={true}
                onClose={onClose}
                onAssetSelect={(asset) => {
                    onSelect(asset);
                    onClose();
                }}
            />
        </>
    );
}
