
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

export type FileCategory = 'manual' | 'guide' | '2d' | '3d' | 'attachment' | 'bom';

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