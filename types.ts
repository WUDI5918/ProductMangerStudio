
export enum PanelType {
  IoModule = 'io-module',
  DriverCard = 'driver-card',
  Gateway = 'gateway',
  Repeater = 'repeater',
  PowerBox = 'power-box',
  TerminalResistor = 'terminal-resistor',
  WireHarnessClip = 'wire-harness-clip',
  CableEndCover = 'cable-end-cover',
  PushInRivet = 'push-in-rivet',
  ElectricRoller = 'electric-roller',
  SystemAccessory = 'system-accessory',
  Library = 'library',
}

export interface LibraryItem {
  id: string;
  panelType: PanelType;
  formState: any;
  generatedName: string;
  productName: string;
  brand: string;
  description?: string;
  partNumber?: string;
  coverImageId?: string;
  coverImageData?: string;
  imageObjectFit?: 'contain' | 'cover' | 'fill';
  customComponents?: CustomComponent[];
  customFileTabs?: { id: string; label: string; icon?: string }[];
}

export interface CustomComponentField {
  id: string;
  key: string;
  values: string[];
}


export interface CustomComponent {
  id: string;
  name: string;
  fields: CustomComponentField[];
  tabName?: string;
  layout?: '1-col' | '2-col' | '3-col';
  imageUrl?: string;
  icon?: string;
}

export interface CustomComponentTemplate {
  id: string;
  name: string;
  fields: CustomComponentField[];
  tabName?: string;
  layout?: '1-col' | '2-col' | '3-col';
  imageUrl?: string;
  icon?: string;
  isGlobal?: boolean;
}

export type FileCategory = 'manual' | 'guide' | '2d' | '3d' | 'attachment' | 'bom' | (string & {});

export interface ProductFile {
  id: string;
  name: string;
  category: FileCategory;
  url: string;
  format: string;
  size: number;
  uploadDate: string;
  customLabel?: string;
}

export interface ProductData {
  libraryItemId: string;
  files: ProductFile[];
}

// ================== Asset Library Types ==================

/** Asset category - matches FileCategory for compatibility */
export type AssetCategory = FileCategory;

/** Asset folder for organizing files */
export interface AssetFolder {
  id: string;                    // Unique ID, e.g. "folder_1704355200000"
  name: string;                  // Folder name
  parentId: string | null;       // Parent folder ID (supports nesting), null = root
  createdAt: number;             // Creation timestamp
  icon?: string;                 // Optional folder icon
  color?: string;                // Optional folder color
}

/** Asset file stored in the central library */
export interface Asset {
  id: string;                    // Unique ID, e.g. "asset_1704355200000"
  name: string;                  // File name (with extension)
  folderId: string | null;       // Parent folder ID, null = root
  category?: AssetCategory;      // Optional: Asset type (manual/2d/3d/bom/attachment)

  // File data is stored separately in IndexedDB as Blob
  format: string;                // File extension (pdf, dwg, step, xlsx...)
  size: number;                  // File size in bytes
  mimeType: string;              // MIME type

  // Metadata
  createdAt: number;
  updatedAt: number;
  tags?: string[];               // Tags for search
  description?: string;          // Description
  version?: string;              // Version number, e.g. "V1.2"

  // Thumbnail (for images/PDF)
  thumbnail?: string;            // Base64 thumbnail
}

/** Link between a product and an asset */
export interface ProductAssetLink {
  id: string;                    // Link ID
  productId: string;             // Data Center product ID
  assetId: string;               // Asset library asset ID
  displayCategory?: AssetCategory;// Optional: Category to display in product
  linkedAt: number;              // Link timestamp
  sortOrder?: number;            // Display order
}