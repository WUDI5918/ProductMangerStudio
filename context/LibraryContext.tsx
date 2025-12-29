

import React, { createContext, useContext } from 'react';
import { LibraryItem } from '../types.ts';

interface LibraryContextType {
  addToLibrary: (item: Omit<LibraryItem, 'id'>) => void;
  addMultipleToLibrary: (items: Omit<LibraryItem, 'id'>[]) => void;
  deleteFromLibrary: (id: string) => void;
  updateLibraryItem: (item: LibraryItem) => void;
}

export const LibraryContext = createContext<LibraryContextType | undefined>(undefined);

export const useLibrary = () => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return context;
};