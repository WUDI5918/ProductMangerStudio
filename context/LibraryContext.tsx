

import React, { createContext, useContext } from 'react';
import { LibraryItem, CustomComponentTemplate } from '../types.ts';

interface LibraryContextType {
  addToLibrary: (item: Omit<LibraryItem, 'id'>) => Promise<void>;
  addMultipleToLibrary: (items: Omit<LibraryItem, 'id'>[]) => Promise<void>;
  deleteFromLibrary: (id: string) => Promise<void>;
  updateLibraryItem: (item: LibraryItem, silent?: boolean) => Promise<void>;
  templates: CustomComponentTemplate[];
  addTemplate: (template: CustomComponentTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  updateTemplate: (template: CustomComponentTemplate) => Promise<void>;
}

export const LibraryContext = createContext<LibraryContextType | undefined>(undefined);

export const useLibrary = () => {
  const context = useContext(LibraryContext);
  if (!context) {
    throw new Error('useLibrary must be used within a LibraryProvider');
  }
  return context;
};