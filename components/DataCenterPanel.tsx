import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useData } from '../context/DataContext.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { LibraryItem, ProductFile, FileCategory, CustomComponent, CustomComponentField, Asset, AssetCategory } from '../types.ts';
import { FileText, Image, Box, Paperclip, Upload, Trash2, Eye, Search, Edit2, Check, ExternalLink, Table2, ChevronDown, ChevronRight, Cpu, Plus, X, Settings, GripVertical, LayoutList, LayoutGrid, Columns3, ArrowUp, ArrowDown, Image as ImageIcon, Save, Star, Library, Bookmark, Printer, Zap, Activity, Layers, Aperture, Command, Database, Server, HardDrive, Shield, Terminal, Cable, Plug, Ruler, Scale, FlaskConical, Gem, Wrench, Hammer, Thermometer, Droplets, Download, Sparkles, Loader2, FolderSearch, Folder, FolderPlus, CircuitBoard, Award, BadgeCheck, ShieldCheck, Code, Braces, BookOpen, Wifi } from 'lucide-react';
import ThreeDViewer from './ThreeDViewer.tsx';
import { DatabaseIcon } from './Icons.tsx';
import * as XLSX from 'xlsx';
import { v4 as uuidv4 } from 'uuid';
import Cropper from 'react-easy-crop';
import getCroppedImg from '../utils/cropImage';
import { useReactToPrint } from 'react-to-print';
import html2pdf from 'html2pdf.js';
import { dbService } from '../services/db';
import * as assetService from '../services/assetService';
import AssetPickerModal from './AssetPickerModal';
import { extractProductDataFromText, generateProductDescription, isGeminiConfigured, getAIProviderName } from '../services/geminiService';
import { extractTextFromPDF, isPDFFile } from '../utils/pdfParser';
import { AISettingsModal, getAISettings } from './AISettingsModal';
import { useNavigation } from '../context/NavigationContext';
import { TAB_ICON_OPTIONS, TabIconMap } from './IconRegistry';

// Internal component to handle buffered input updates (fixes IME issues and reduces re-renders)
const BufferedInput = ({ value: initialValue, onSave, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { value: string, onSave: (val: string) => void }) => {
    const [value, setValue] = useState(initialValue);

    useEffect(() => {
        setValue(initialValue);
    }, [initialValue]);

    return (
        <input
            {...props}
            className={className}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={() => {
                if (value !== initialValue) {
                    onSave(value);
                }
            }}
            onKeyDown={(e) => {
                if (e.key === 'Enter') {
                    e.currentTarget.blur();
                }
                props.onKeyDown?.(e);
            }}
        />
    );
};

interface DataCenterPanelProps {
    items: LibraryItem[];
}

const FILE_TABS: { id: FileCategory; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'manual', label: '产品手册', icon: FileText },
    { id: 'guide', label: '指导手册', icon: FileText },
    { id: '2d', label: '2D图纸', icon: Image },
    { id: '3d', label: '3D图纸', icon: Box },
    { id: 'bom', label: '产品BOM', icon: Table2 },
    { id: 'attachment', label: '其他附件', icon: Paperclip },
];

const ICON_OPTIONS = [
    { id: 'Cpu', icon: Cpu },
    { id: 'Zap', icon: Zap },
    { id: 'Activity', icon: Activity },
    { id: 'Settings', icon: Settings },
    { id: 'Layers', icon: Layers },
    { id: 'Database', icon: Database },
    { id: 'Server', icon: Server },
    { id: 'Shield', icon: Shield },
    { id: 'Terminal', icon: Terminal },
    { id: 'HardDrive', icon: HardDrive },
    { id: 'Aperture', icon: Aperture },
    { id: 'Command', icon: Command },
    // Wiring (接线参数)
    { id: 'Cable', icon: Cable },
    { id: 'Plug', icon: Plug },
    // Physical (物理数据)
    { id: 'Ruler', icon: Ruler },
    { id: 'Scale', icon: Scale },
    // Material (材料参数)
    { id: 'FlaskConical', icon: FlaskConical },
    { id: 'Gem', icon: Gem },
    // Mechanical (机械参数)
    { id: 'Wrench', icon: Wrench },
    { id: 'Hammer', icon: Hammer },
    // Environment (环境要求)
    { id: 'Thermometer', icon: Thermometer },
    { id: 'Droplets', icon: Droplets },
];

const getComponentIcon = (iconName?: string) => {
    const found = ICON_OPTIONS.find(opt => opt.id === iconName);
    return found ? found.icon : Cpu;
};

// Create a map for quick lookup needed in the report rendering
const iconMap = ICON_OPTIONS.reduce((acc, curr) => {
    acc[curr.id] = curr.icon;
    return acc;
}, {} as Record<string, React.ComponentType<{ className?: string }>>);

// Custom Delete Confirmation Modal
import DeleteConfirmationModal from './DeleteConfirmationModal';
import EditCustomTabModal from './EditCustomTabModal';

const DataCenterPanel: React.FC<DataCenterPanelProps> = ({ items }) => {
    const { getFiles, addFile, removeFile } = useData();
    const { updateLibraryItem: syncLibraryItem, templates, addTemplate, deleteTemplate, updateTemplate } = useLibrary();
    const { navigateToAsset, highlightProductId, clearProductHighlight } = useNavigation();

    // Independent Dataset Management
    const [datasets, setDatasets] = useState<(LibraryItem & { createdAt: string })[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // Delete Modal State
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<{ id: string; name: string } | null>(null);
    const [tabToDelete, setTabToDelete] = useState<string | null>(null);
    const [tabToEdit, setTabToEdit] = useState<{ label: string; icon: string } | null>(null);

    const fetchDatasets = async () => {
        // Only set loading true if it's the very first load or explicit reload logic
        // But for background refreshes we might want to keep it subtle.
        // For now, let's wrap it.
        try {
            const dbDatasets = await dbService.getDatasets();
            setDatasets(dbDatasets.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDatasets();
    }, [items]); // Re-fetch when items (library) changes to catch new additions

    // Handle navigation highlight (from AssetUsageModal "Jump to Product")
    useEffect(() => {
        if (highlightProductId) {
            // Select the product
            setSelectedItemId(highlightProductId);

            // Scroll to the product card after a short delay
            setTimeout(() => {
                const element = document.getElementById(`product-card-${highlightProductId}`);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }, 300);

            clearProductHighlight();
        }
    }, [highlightProductId, clearProductHighlight]);

    // Wrap library update to trigger local re-fetch and state update
    const updateLibraryItem = async (item: LibraryItem, silent?: boolean) => {
        // Optimistic update for immediate UI feedback
        setDatasets(prev => {
            const index = prev.findIndex(d => d.id === item.id);
            if (index >= 0) {
                const newDatasets = [...prev];
                newDatasets[index] = { ...newDatasets[index], ...item };
                return newDatasets;
            }
            return prev;
        });

        await syncLibraryItem(item, silent);
        // We still fetch to ensure DB consistency / sync from other tabs
        fetchDatasets();
    };

    const handleDeleteDataset = async (id: string, e: React.MouseEvent) => {
        // Prevent event from bubbling to the parent button (selection)
        e.preventDefault();
        e.stopPropagation();

        const item = datasets.find(d => d.id === id);
        if (item) {
            setItemToDelete({ id: item.id, name: item.generatedName });
            setDeleteModalOpen(true);
        }
    };

    const confirmDeleteDataset = async () => {
        if (!itemToDelete) return;

        const id = itemToDelete.id;
        await dbService.deleteDataset(id);

        if (selectedItemId === id) {
            setSelectedItemId(null);
        }
        // Immediate local remove
        setDatasets(prev => prev.filter(d => d.id !== id));

        setDeleteModalOpen(false);
        setItemToDelete(null);
    };

    const [selectedItemId, setSelectedItemId] = useState<string | null>(() => {
        return localStorage.getItem('dc_selectedItemId') || (items.length > 0 ? items[0].id : null);
    });
    const [activeTab, setActiveTab] = useState<string>(() => {
        return (localStorage.getItem('dc_activeTab')) || 'manual';
    });
    const [searchTerm, setSearchTerm] = useState(() => {
        return localStorage.getItem('dc_searchTerm') || '';
    });
    const [previewFile, setPreviewFile] = useState<ProductFile | null>(null);
    const [files, setFiles] = useState<ProductFile[]>([]);
    const [showAssetPicker, setShowAssetPicker] = useState(false);

    // Editable fields state
    const [isEditing, setIsEditing] = useState(false);
    const [editForm, setEditForm] = useState<{ partNumber: string; description: string }>({ partNumber: '', description: '' });

    // Preview image state
    const [mainImageUrl, setMainImageUrl] = useState<string | null>(null);

    // BOM data state
    const [bomData, setBomData] = useState<{ headers: string[]; rows: string[][] } | null>(null);
    const [activeBomFileId, setActiveBomFileId] = useState<string | null>(() => {
        const saved = localStorage.getItem('dc_activeBomFileId');
        return saved && saved !== '' ? saved : null;
    });
    const [isBomCollapsed, setIsBomCollapsed] = useState(() => localStorage.getItem('dc_isBomCollapsed') === 'true');

    // Custom Components Modal state
    const [showComponentsModal, setShowComponentsModal] = useState(false);

    const [showReportModal, setShowReportModal] = useState(false);
    const [showReportSettings, setShowReportSettings] = useState(false);
    const [expandedComponents, setExpandedComponents] = useState<Set<string>>(new Set());
    const [activeIconPickerId, setActiveIconPickerId] = useState<string | null>(null);
    const [imageObjectFit, setImageObjectFit] = useState<'contain' | 'cover' | 'fill'>('contain');

    // Cropper State
    const [imageSrc, setImageSrc] = useState<string | null>(null);

    // Report Footer State
    const [reportPreparedBy, setReportPreparedBy] = useState('Product Design Dept.');
    const [reportAuthenticatedBy, setReportAuthenticatedBy] = useState('Production Lead');
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [aspect, setAspect] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
    const [isCropping, setIsCropping] = useState(false);

    // Custom File Tabs State
    const [isAddingTab, setIsAddingTab] = useState(false);
    const [newTabName, setNewTabName] = useState('');
    const [newTabIcon, setNewTabIcon] = useState('Folder');
    const [showIconPicker, setShowIconPicker] = useState(false);

    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const reportRef = useRef<HTMLDivElement>(null);
    const pdfInputRef = useRef<HTMLInputElement>(null);

    // AI PDF Extraction State
    const [isAiExtracting, setIsAiExtracting] = useState(false);
    const [aiError, setAiError] = useState<string | null>(null);
    const [showAiSettings, setShowAiSettings] = useState(false);
    const [showPdfSelectModal, setShowPdfSelectModal] = useState(false);

    // Filter available PDF manuals
    const manualPdfFiles = useMemo(() => {
        return files.filter(f => f.category === 'manual' && f.name.toLowerCase().endsWith('.pdf'));
    }, [files]);

    // React-to-print hook for high-quality PDF export with full color support
    const handlePrintPdf = useReactToPrint({
        contentRef: reportRef,
        pageStyle: `
            @page {
                size: A4;
                margin: 10mm;
            }
            @media print {
                html, body {
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                    color-adjust: exact !important;
                }
                * {
                    -webkit-print-color-adjust: exact !important;
                    print-color-adjust: exact !important;
                    color-adjust: exact !important;
                }
                .no-print {
                    display: none !important;
                }
            }
        `,
    });

    const handleImageUploadTrigger = () => {
        if (isEditing && fileInputRef.current) {
            fileInputRef.current.click();
        }
    };

    const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const url = URL.createObjectURL(file);
            setImageSrc(url);
            setIsCropping(true);
            // setMainImageUrl(url); // Moved to crop confirm
        }
        // Reset input
        e.target.value = '';
    };

    const onCropComplete = (croppedArea: any, croppedAreaPixels: any) => {
        setCroppedAreaPixels(croppedAreaPixels);
    };

    const handleCropConfirm = async () => {
        if (!imageSrc || !croppedAreaPixels) return;
        try {
            const croppedImage = await getCroppedImg(
                imageSrc,
                croppedAreaPixels,
                rotation
            );
            setMainImageUrl(croppedImage);
            if (selectedItem) {
                updateLibraryItem({ ...selectedItem, coverImageData: croppedImage, coverImageId: undefined }, true);
            }
            setIsCropping(false);
            setImageSrc(null); // Cleanup
        } catch (e) {
            console.error(e);
        }
    };

    // AI PDF Extraction Handler
    const handleAiPdfExtract = async (file: ProductFile) => {
        if (!selectedItem) return;

        if (!isGeminiConfigured()) {
            setAiError('AI API Key 未配置。请在 .env.local 文件中设置 VITE_DEEPSEEK_API_KEY 或 VITE_GEMINI_API_KEY');
            return;
        }

        setIsAiExtracting(true);
        setAiError(null);
        setShowPdfSelectModal(false);

        try {
            // Fetch blob from Object URL
            const response = await fetch(file.url);
            const blob = await response.blob();
            const pdfFile = new File([blob], file.name, { type: 'application/pdf' });

            // Step 1: Extract text from PDF
            const pdfText = await extractTextFromPDF(pdfFile);

            if (!pdfText || pdfText.trim().length < 50) {
                throw new Error('PDF 内容太少，无法提取有效数据');
            }

            // Step 2: Send to AI for structured extraction
            const extractedData = await extractProductDataFromText(pdfText);

            // Get current AI Settings for tab mode
            const aiSettings = getAISettings();
            const isSingleTab = aiSettings.componentGenerationMode === 'single_tab';

            // Step 3: Convert extracted components to CustomComponent format
            const newComponents: CustomComponent[] = extractedData.components.map(comp => ({
                id: uuidv4(),
                name: comp.name,
                // Tab Mode Logic
                tabName: isSingleTab ? '技术参数' : comp.tabName,
                // Icon Mapping
                icon: comp.icon,
                fields: comp.fields.map(f => ({
                    id: uuidv4(),
                    key: f.key,
                    values: f.values
                }))
            }));

            // Step 4: Update the library item with new components
            const existingComponents = selectedItem.customComponents || [];
            const updatedComponents = [...existingComponents, ...newComponents];

            // Also update description if extracted
            const updates: Partial<LibraryItem> = {
                customComponents: updatedComponents
            };

            if (extractedData.description && !selectedItem.description) {
                updates.description = extractedData.description;
            }

            updateLibraryItem({ ...selectedItem, ...updates }, true);

            setAiError(null);
            alert(`✅ AI 识别成功！\n\n已自动创建 ${newComponents.length} 个组件：\n${newComponents.map(c => `• ${c.name}`).join('\n')}`);

        } catch (error) {
            console.error('AI extraction failed:', error);
            setAiError(error instanceof Error ? error.message : 'AI 提取失败，请重试');
        } finally {
            setIsAiExtracting(false);
        }
    };

    const handleAiButtonClick = () => {
        if (manualPdfFiles.length === 0) {
            setAiError('未找到产品手册(PDF)。请先在"数据列表-产品手册"类别上传 PDF 文件。');
            return;
        }
        setShowPdfSelectModal(true);
    };



    useEffect(() => {
        if (selectedItemId) {
            localStorage.setItem('dc_selectedItemId', selectedItemId);
        } else {
            localStorage.removeItem('dc_selectedItemId');
        }
    }, [selectedItemId]);

    useEffect(() => {
        localStorage.setItem('dc_activeTab', activeTab);
    }, [activeTab]);

    useEffect(() => {
        localStorage.setItem('dc_activeBomFileId', activeBomFileId || '');
    }, [activeBomFileId]);

    useEffect(() => {
        localStorage.setItem('dc_isBomCollapsed', String(isBomCollapsed));
    }, [isBomCollapsed]);

    useEffect(() => {
        localStorage.setItem('dc_searchTerm', searchTerm);
    }, [searchTerm]);

    // Parse BOM Excel file
    const parseBomFile = async (file: ProductFile) => {
        console.log('parseBomFile called for:', file.name, file.id);
        if (!['xlsx', 'xls', 'csv'].includes(file.format)) {
            console.log('Unsupported BOM format:', file.format);
            return;
        }

        try {
            let arrayBuffer: ArrayBuffer;

            // Handle both DataURL (from fresh upload) and ObjectURL (from IndexedDB)
            if (file.url.startsWith('data:')) {
                // DataURL format - decode base64
                const base64 = file.url.split(',')[1];
                if (!base64) {
                    console.error('No base64 data found in DataURL');
                    return;
                }
                const binaryString = atob(base64);
                const bytes = new Uint8Array(binaryString.length);
                for (let i = 0; i < binaryString.length; i++) {
                    bytes[i] = binaryString.charCodeAt(i);
                }
                arrayBuffer = bytes.buffer;
            } else if (file.url.startsWith('blob:')) {
                // ObjectURL format - fetch the blob
                const response = await fetch(file.url);
                const blob = await response.blob();
                arrayBuffer = await blob.arrayBuffer();
            } else {
                console.error('Unknown URL format:', file.url.substring(0, 50));
                return;
            }

            const workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
            const sheetName = workbook.SheetNames[0];
            const firstSheet = workbook.Sheets[sheetName];
            const jsonData: any[][] = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });

            console.log('BOM JSON parsed, rows:', jsonData.length);

            if (jsonData.length > 0) {
                const headers = jsonData[0].map((h: any) => String(h || ''));
                const rows = jsonData.slice(1).map((row: any[]) => row.map(cell => String(cell ?? '')));
                setBomData({ headers, rows });
                setActiveBomFileId(file.id);
                console.log('setBomData successfully called');
            } else {
                console.warn('BOM file is empty');
                setBomData(null);
            }
        } catch (error) {
            console.error('Failed to parse BOM file:', error);
            setBomData(null);
        }
    };

    // Fetch files when item selected
    // Memoize selectedItem first to be used in effects
    const selectedItem = useMemo(() => {
        // Data Center should ONLY show items that exist in its own datasets (IndexedDB)
        // This prevents showing items that are only in the Library but not synced to Data Center
        const dsItem = datasets.find(d => d.id === selectedItemId);
        if (!dsItem) return null;

        // If the item also exists in Library, merge to get latest metadata
        const libItem = items.find(i => i.id === selectedItemId);
        if (libItem) {
            return { ...dsItem, ...libItem };
        }
        return dsItem;
    }, [datasets, items, selectedItemId]);

    // Auto-clear selection if the selected item is not in datasets
    useEffect(() => {
        if (selectedItemId && datasets.length > 0 && !datasets.find(d => d.id === selectedItemId)) {
            // Selected item is not in Data Center, clear selection
            setSelectedItemId(null);
        }
    }, [selectedItemId, datasets]);

    // Fetch files when item selected
    React.useEffect(() => {
        if (selectedItemId) {
            Promise.all([
                getFiles(selectedItemId),
                assetService.getProductAssetsWithURLs(selectedItemId)
            ]).then(([legacyFiles, assets]) => {
                const assetFiles = assets.map(a => ({
                    id: a.linkId,
                    name: a.name,
                    category: (a.category || 'attachment') as FileCategory,
                    url: a.url,
                    format: a.format,
                    size: a.size,
                    uploadDate: new Date(a.createdAt).toISOString(),
                    // Internal pointers
                    isAsset: true,
                    linkId: a.linkId,
                    assetId: a.id
                })) as unknown as ProductFile[];

                setFiles([...legacyFiles, ...assetFiles]);

                // Reset BOM data so it can be re-parsed for the new product
                setBomData(null);
            });
        } else {
            setFiles([]);
            setMainImageUrl(null);
            setBomData(null);
            setActiveBomFileId(null);
        }
    }, [selectedItemId, getFiles]); // Removed 'items' dependency to avoid re-fetching files just because library changed

    // Robust Image Resolution Effect
    useEffect(() => {
        if (!selectedItem) {
            setMainImageUrl(null);
            setImageObjectFit('contain');
            return;
        }

        if (selectedItem.imageObjectFit) {
            setImageObjectFit(selectedItem.imageObjectFit);
        }

        // 1. Priority: Custom Cropped Image Data (Base64 stored in Dataset)
        // This persists even if files or library items are deleted
        if (selectedItem.coverImageData) {
            setMainImageUrl(selectedItem.coverImageData);
            return;
        }

        // 2. Secondary: Linked File ID
        if (selectedItem.coverImageId) {
            // Try to find in currently loaded files
            const file = files.find(f => f.id === selectedItem.coverImageId);
            if (file) {
                setMainImageUrl(file.url);
                return;
            }
        }

        // 3. Fallback: First available 2D image
        const first2D = files.find(f => f.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(f.format));
        if (first2D) {
            setMainImageUrl(first2D.url);
        } else {
            setMainImageUrl(null);
        }
    }, [selectedItem, files]);

    // Auto-parse BOM file when files load or activeBomFileId changes
    useEffect(() => {
        console.log('Auto-parse effect triggered:', { activeBomFileId, filesCount: files.length, hasBomData: !!bomData });
        if (activeBomFileId && files.length > 0) {
            const bomFile = files.find(f => f.id === activeBomFileId && f.category === 'bom');
            if (bomFile) {
                if (!bomData) {
                    console.log('Auto-parsing file:', bomFile.name);
                    parseBomFile(bomFile);
                }
            } else {
                console.log('Persisted BOM file not found in current product, clearing');
                setActiveBomFileId(null);
                setBomData(null);
            }
        } else if (!activeBomFileId && bomData) {
            setBomData(null);
        }
    }, [files, activeBomFileId, bomData]);

    console.log('DataCenterPanel rendering, states:', { activeTab, selectedItemId, activeBomFileId, hasBomData: !!bomData });

    // Sync edit form with selected item

    // Sync edit form with selected item
    useEffect(() => {
        if (selectedItem) {
            setEditForm({
                partNumber: selectedItem.partNumber || '',
                description: selectedItem.description || ''
            });
            setIsEditing(false);
        }
    }, [selectedItem]);

    const handleSaveInfo = () => {
        if (!selectedItem) return;
        const updatedItem = {
            ...selectedItem,
            partNumber: editForm.partNumber,
            description: editForm.description
        };
        updateLibraryItem(updatedItem);
        setIsEditing(false);
    };

    const filteredDatasets = useMemo(() => {
        if (!searchTerm) return datasets;
        return datasets.filter(i =>
            i.generatedName.toLowerCase().includes(searchTerm.toLowerCase()) ||
            i.productName.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [datasets, searchTerm]);

    const currentFiles = useMemo(() => {
        return files.filter(f => f.category === activeTab);
    }, [files, activeTab]);

    // Dynamic Tabs from Custom Components and Custom File Tabs
    const dynamicTabs = useMemo(() => {
        if (!selectedItem) return FILE_TABS;

        // 1. Custom File Tabs (User defined folders)
        const customFileTabs = (selectedItem.customFileTabs || []).map(t => ({
            id: t.label, // Use label as the ID/category
            label: t.label,
            icon: t.icon ? (TabIconMap[t.icon] || Folder) : Folder,
            isCustomFileTab: true
        }));

        // 2. Custom Components Tabs
        const componentTabs = Array.from(new Set((selectedItem.customComponents || [])
            .map(c => c.tabName)
            .filter((name): name is string => !!name)
        )).map(name => ({
            id: `comp_${name}`,
            label: name,
            icon: Cpu,
            isComponent: true
        }));

        // Order: Custom Files -> Default Files -> Components
        // Or: Default Files -> Custom Files -> Components
        return [...FILE_TABS, ...customFileTabs, ...componentTabs];
    }, [selectedItem]);

    // Auto-switch tab if current one becomes invalid (e.g. after deleting a tab or switching products)
    useEffect(() => {
        if (dynamicTabs.length > 0 && !dynamicTabs.some(t => t.id === activeTab)) {
            setActiveTab('manual');
        }
    }, [dynamicTabs, activeTab]);

    const handleAddCustomTab = async () => {
        if (!newTabName.trim() || !selectedItem) return;
        const name = newTabName.trim();

        // Validation
        if (name.toLowerCase().startsWith('comp_')) {
            alert('标签名称不能以 "comp_" 开头');
            return;
        }

        // Check duplicates (checking both ID and Label to avoid conflicts with reserved keys or visual names)
        if (dynamicTabs.some(t => t.id === name || t.label === name)) {
            alert('标签名称已存在');
            return;
        }

        const newTab = { id: uuidv4(), label: name, icon: newTabIcon };
        const updatedTabs = [...(selectedItem.customFileTabs || []), newTab];
        updateLibraryItem({ ...selectedItem, customFileTabs: updatedTabs }, true);

        setNewTabName('');
        setNewTabIcon('Folder');
        setIsAddingTab(false);
        setActiveTab(name);
    };

    const handleDeleteCustomTab = (tabLabel: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setTabToDelete(tabLabel);
    };

    const handleEditCustomTab = (e: React.MouseEvent, tabLabel: string) => {
        e.stopPropagation();
        if (!selectedItem) return;
        const found = selectedItem.customFileTabs?.find(t => t.label === tabLabel);
        const iconId = found?.icon || 'Folder';
        setTabToEdit({ label: tabLabel, icon: iconId });
    };

    const handleSaveEditedTab = async (newName: string, newIcon: string) => {
        if (!selectedItem || !tabToEdit) return;
        const oldName = tabToEdit.label;

        // 1. Rename Duplicate Check
        if (newName !== oldName) {
            if (dynamicTabs.some(t => t.id === newName || t.label === newName)) {
                alert('标签名称已存在');
                return;
            }
        }

        // 2. Update Tab Definition
        const updatedTabs = (selectedItem.customFileTabs || []).map(t =>
            t.label === oldName ? { ...t, label: newName, icon: newIcon } : t
        );

        // Save tabs first
        await updateLibraryItem({ ...selectedItem, customFileTabs: updatedTabs }, false);

        // 3. Update Files if renamed
        if (newName !== oldName) {
            const filesToUpdate = files.filter(f => f.category === oldName);
            await Promise.all(filesToUpdate.map(async (file) => {
                if ((file as any).isAsset) { // Asset Link
                    await assetService.updateLinkCategory((file as any).linkId, newName as AssetCategory);
                } else { // Local File
                    await dbService.updateFileCategory(file.id, newName);
                }
            }));

            // Re-fetch files to reflect category changes locally
            // This is handled by updateLibraryItem which calls fetchDatasets, but useData().getFiles dependency logic might need trigger.
            // Actually getFiles is called when selectedItemId changes.
            // We should manually trigger a file refresh or rely on parent updates.
            // Since we modified selectedItem, `useEffect` [selectedItemId, getFiles] won't trigger if ID is same.
            // But `setFiles` with new data is needed.
            setFiles(prev => prev.map(f => f.category === oldName ? { ...f, category: newName } : f));
        }

        // 4. Update Active Tab
        if (activeTab === oldName) {
            setActiveTab(newName);
        }

        setTabToEdit(null);
    };

    const confirmDeleteCustomTab = async () => {
        if (!selectedItem || !tabToDelete) return;
        const tabLabel = tabToDelete;

        // 1. Remove files in this category
        const filesToRemove = files.filter(f => f.category === tabLabel);
        for (const file of filesToRemove) {
            await handleRemove(file.id);
        }

        // 2. Remove the tab
        const updatedTabs = (selectedItem.customFileTabs || []).filter(t => t.label !== tabLabel);
        updateLibraryItem({ ...selectedItem, customFileTabs: updatedTabs }, true);

        if (activeTab === tabLabel) {
            setActiveTab('manual');
        }
        setTabToDelete(null);
    };

    const activeComponents = useMemo(() => {
        if (!selectedItem || !activeTab.startsWith('comp_')) return [];
        const tabName = activeTab.replace('comp_', '');
        return selectedItem.customComponents?.filter(c => c.tabName === tabName) || [];
    }, [selectedItem, activeTab]);

    const previewImages = useMemo(() => {
        return files.filter(f => f.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(f.format));
    }, [files]);

    const handleAssetSelect = async (asset: Asset) => {
        if (!selectedItemId) return;

        try {
            // Link the asset to the product with the current tab as category
            await assetService.linkAssetToProduct(selectedItemId, asset.id, activeTab as AssetCategory);

            // Refresh files list to show the new link
            const [legacyFiles, assets] = await Promise.all([
                getFiles(selectedItemId),
                assetService.getProductAssetsWithURLs(selectedItemId)
            ]);

            const assetFiles = assets.map(a => ({
                id: a.linkId,
                name: a.name,
                category: (a.category || 'attachment') as FileCategory,
                url: a.url,
                format: a.format,
                size: a.size,
                uploadDate: new Date(a.createdAt).toISOString(),
                isAsset: true,
                linkId: a.linkId,
                assetId: a.id
            })) as unknown as ProductFile[];

            const allFiles = [...legacyFiles, ...assetFiles];
            setFiles(allFiles);

            // If it's a 2D image and we don't have a main image yet, set it and persist
            if (activeTab === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(asset.format) && !mainImageUrl) {
                const newLink = assetFiles.find(a => (a as any).assetId === asset.id);
                if (newLink) {
                    setMainImageUrl(newLink.url); // Use blob URL

                    // Optimistic update for local datasets state
                    setDatasets(prev => {
                        const index = prev.findIndex(d => d.id === selectedItemId);
                        if (index >= 0) {
                            const newDatasets = [...prev];
                            newDatasets[index] = { ...newDatasets[index], coverImageId: newLink.id, coverImageData: undefined };
                            return newDatasets;
                        }
                        return prev;
                    });

                    if (selectedItem) {
                        updateLibraryItem({ ...selectedItem, coverImageId: newLink.id, coverImageData: undefined }, true);
                    }
                }
            }
        } catch (error) {
            console.error('Failed to link asset:', error);
            // Optionally show toast
        }
    };



    const handleRemove = async (fileId: string) => {
        if (!selectedItemId) return;
        const removedFile = files.find(f => f.id === fileId) as any;
        setFiles(prev => prev.filter(f => f.id !== fileId));

        if (removedFile?.isAsset && removedFile?.linkId) {
            await assetService.unlinkAssetFromProduct(removedFile.linkId);
        } else {
            await removeFile(selectedItemId, fileId);
        }

        // If we removed the linked cover image, clear it or pick another one
        if (selectedItem && (selectedItem.coverImageId === fileId || removedFile?.url === mainImageUrl)) {
            const remainingImages = files.filter(f => f.id !== fileId && f.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(f.format));
            const nextImage = remainingImages.length > 0 ? remainingImages[0] : null;

            setMainImageUrl(nextImage ? nextImage.url : null);
            updateLibraryItem({
                ...selectedItem,
                coverImageId: nextImage ? nextImage.id : undefined,
                coverImageData: undefined
            }, true);
        }

        // Clear BOM data if removed
        if (removedFile?.id === activeBomFileId) {
            setBomData(null);
            setActiveBomFileId(null);
        }
    };

    const renderFilePreview = (file: ProductFile) => {
        if (file.category === '3d') {
            return (
                <div className="h-96 w-full border rounded-lg bg-gray-100 relative shadow-inner">
                    <ThreeDViewer url={file.url} format={file.format} />
                </div>
            );
        }
        if (file.category === '2d' && ['png', 'jpg', 'jpeg', 'svg'].includes(file.format)) {
            return <img src={file.url} alt={file.name} className="max-h-96 max-w-full object-contain mx-auto shadow-sm rounded-lg" />;
        }
        if (file.format === 'pdf') {
            return <iframe src={file.url} className="w-full h-[600px] border rounded shadow-sm" title={file.name}></iframe>;
        }

        return (
            <div className="flex flex-col items-center justify-center h-64 bg-gray-50 text-gray-500 rounded-lg border border-dashed border-gray-300">
                <Paperclip className="h-12 w-12 text-gray-300 mb-4" />
                <p>暂不支持该格式在线预览</p>
                <a href={file.url} download={file.name} className="mt-4 text-orange-500 font-medium hover:underline">下载文件查看</a>
            </div>
        );
    };

    return (
        <div className="flex h-full bg-white overflow-hidden">
            {/* Sidebar List */}
            <div className="w-80 border-r border-gray-200 flex flex-col bg-white">
                <div className="p-4 border-b border-gray-100 bg-white sticky top-0 z-20">
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="搜索产品型号..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm transition-all focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 bg-gray-50"
                        />
                    </div>
                </div>
                <div className="flex-grow overflow-y-auto custom-scrollbar">
                    {filteredDatasets.map(item => (
                        <div
                            key={item.id}
                            id={`product-card-${item.id}`}
                            onClick={() => {
                                if (selectedItemId !== item.id) {
                                    // Clear expanded components when switching products
                                    setExpandedComponents(new Set());
                                }
                                setSelectedItemId(item.id);
                                setPreviewFile(null);
                            }}
                            className={`w-full text-left p-4 pr-3 border-b border-gray-50 hover:bg-orange-50 transition-all group relative cursor-pointer ${selectedItemId === item.id
                                ? 'bg-orange-50 border-l-4 border-l-orange-500'
                                : 'border-l-4 border-l-transparent'
                                }`}
                        >
                            <div className="font-semibold text-gray-800 truncate group-hover:text-orange-600 transition-colors pr-6">{item.generatedName}</div>
                            <div className="text-xs text-gray-500 mt-1 flex justify-between items-end">
                                <span className="truncate flex-grow mr-2">{item.productName}</span>
                                {item.partNumber && <span className="bg-gray-200 px-1.5 rounded-sm font-mono scale-90 shrink-0">{item.partNumber}</span>}
                            </div>

                            {/* Independent Delete for dataset in Sidebar */}
                            <button
                                onClick={(e) => handleDeleteDataset(item.id, e)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all hover:bg-red-50 text-gray-400 hover:text-red-500 z-10"
                                title="从数据中心移除（不删除型号库型号）"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}

                    {isLoading ? null : filteredDatasets.length === 0 ? (
                        <div className="p-12 text-center">
                            <DatabaseIcon className="h-12 w-12 text-gray-200 mx-auto" />
                            <div className="mt-4 text-gray-400 text-sm">无匹配项</div>
                        </div>
                    ) : null}
                </div>
            </div>

            {/* Main Content */}
            <div className="flex-grow flex flex-col h-full overflow-hidden bg-white">
                {selectedItem ? (
                    <>
                        {/* Premium Header Layout */}
                        <div className="p-8 border-b border-gray-100 bg-white">
                            <div className="flex gap-10">
                                {/* Left: Image Preview Section */}
                                <div className="w-72 flex-shrink-0 relative group/image">
                                    <div
                                        className={`aspect-square w-72 overflow-hidden flex items-center justify-center relative cursor-default ${isEditing ? 'cursor-pointer hover:border-blue-300 hover:ring-2 hover:ring-blue-50 transition-all border border-transparent rounded-xl' : ''}`}
                                        onDoubleClick={handleImageUploadTrigger}
                                        title={isEditing ? "双击上传图片" : ""}
                                    >
                                        <input
                                            type="file"
                                            ref={fileInputRef}
                                            className="hidden"
                                            accept="image/*"
                                            onChange={handleImageFileChange}
                                        />
                                        {mainImageUrl ? (
                                            <img
                                                src={mainImageUrl}
                                                alt="Product Main"
                                                className={`w-full h-full transition-transform duration-500 ${isEditing ? '' : 'group-hover/image:scale-105'}`}
                                                style={{ objectFit: imageObjectFit }}
                                            />
                                        ) : (
                                            <div className="flex flex-col items-center justify-center text-gray-300">
                                                <Image className="h-20 w-20 mb-2 opacity-20" />
                                                <span className="text-sm font-medium opacity-50">{isEditing ? '双击上传' : '暂无产品图'}</span>
                                            </div>
                                        )}

                                        {/* Image Settings Overlay (Edit Mode Only) */}
                                        {isEditing && (
                                            <div className="absolute top-2 right-2 flex gap-1 bg-white/90 backdrop-blur rounded-lg shadow-sm border border-gray-100 p-1 opacity-0 group-hover/image:opacity-100 transition-opacity">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setImageObjectFit('contain');
                                                        if (selectedItem) updateLibraryItem({ ...selectedItem, imageObjectFit: 'contain' }, true);
                                                    }}
                                                    className={`p-1.5 rounded ${imageObjectFit === 'contain' ? 'bg-blue-100 text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                                                    title="完整显示 (Contain)"
                                                >
                                                    <Box className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setImageObjectFit('cover');
                                                        if (selectedItem) updateLibraryItem({ ...selectedItem, imageObjectFit: 'cover' }, true);
                                                    }}
                                                    className={`p-1.5 rounded ${imageObjectFit === 'cover' ? 'bg-blue-100 text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                                                    title="填充裁剪 (Cover)"
                                                >
                                                    <Image className="w-3.5 h-3.5" />
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setImageObjectFit('fill');
                                                        if (selectedItem) updateLibraryItem({ ...selectedItem, imageObjectFit: 'fill' }, true);
                                                    }}
                                                    className={`p-1.5 rounded ${imageObjectFit === 'fill' ? 'bg-blue-100 text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                                                    title="拉伸填充 (Fill)"
                                                >
                                                    <LayoutGrid className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>

                                    {/* Thumbnails */}
                                    {previewImages.length > 0 && (
                                        <div className="flex gap-2 mt-4 overflow-x-auto pb-2 custom-scrollbar">
                                            {previewImages.map((img) => (
                                                <button
                                                    key={img.id}
                                                    onClick={() => {
                                                        setMainImageUrl(img.url);
                                                        if (selectedItem) {
                                                            updateLibraryItem({ ...selectedItem, coverImageId: img.id, coverImageData: undefined }, true);
                                                        }
                                                    }}
                                                    className={`w-16 h-16 rounded-lg border-2 flex-shrink-0 transition-all ${mainImageUrl === img.url ? 'border-orange-500 shadow-md ring-2 ring-orange-100' : 'border-gray-100 grayscale hover:grayscale-0'}`}
                                                >
                                                    <img src={img.url} className="w-full h-full object-contain p-1" alt="Thumbnail" />
                                                </button>
                                            ))}
                                        </div>
                                    )}

                                </div>

                                {/* Right: Product Details Section */}
                                <div className="flex-grow relative pt-2">
                                    <div className="flex justify-between items-start mb-4">
                                        <div>
                                            <div className="flex flex-col gap-1">
                                                <h1 className="text-4xl font-black text-gray-900 tracking-tight leading-tight">
                                                    {selectedItem.generatedName}
                                                </h1>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-xl text-gray-500 font-bold">
                                                        {selectedItem.productName}
                                                    </span>
                                                    <span className="px-2 py-0.5 bg-gray-900 text-white rounded text-[10px] font-bold uppercase tracking-wider shadow-sm transform translate-y-px">
                                                        {selectedItem.brand}
                                                    </span>
                                                    {selectedItem.partNumber && (
                                                        <span className="font-mono text-xs text-gray-400 bg-gray-50 px-2 py-0.5 rounded border border-gray-100">
                                                            PN: {selectedItem.partNumber}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => setShowReportModal(true)}
                                                className="p-2 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-full transition-all"
                                                title="生成产品规格报告"
                                            >
                                                <Printer className="h-6 w-6" />
                                            </button>
                                            <button
                                                onClick={() => setShowComponentsModal(true)}
                                                className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-full transition-all"
                                                title="配置自定义组件"
                                            >
                                                <Settings className="h-6 w-6" />
                                            </button>
                                            {!isEditing && (
                                                <button
                                                    onClick={() => setIsEditing(true)}
                                                    className="p-2 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-full transition-all"
                                                    title="编辑产品信息"
                                                >
                                                    <Edit2 className="h-6 w-6" />
                                                </button>
                                            )}
                                        </div>
                                    </div>

                                    {/* Editable Area */}
                                    {isEditing ? (
                                        <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 mt-4 space-y-5 animate-in fade-in slide-in-from-top-2">
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 px-1">订货号 (Part NO.)</label>
                                                <input
                                                    type="text"
                                                    value={editForm.partNumber}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, partNumber: e.target.value }))}
                                                    className="w-full p-3 border border-slate-300 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all font-mono text-lg bg-white"
                                                    placeholder="请输入订货号, 如: 2907919"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5 px-1">详细描述</label>
                                                <textarea
                                                    value={editForm.description}
                                                    onChange={(e) => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                                                    className="w-full p-4 border border-slate-300 rounded-xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all h-32 resize-none leading-relaxed bg-white"
                                                    placeholder="请输入产品详细功能描述、额定参数等..."
                                                />
                                            </div>
                                            <div className="flex justify-end gap-3 pt-2">
                                                <button
                                                    onClick={() => setIsEditing(false)}
                                                    className="px-6 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors shadow-sm"
                                                >
                                                    取消
                                                </button>
                                                <button
                                                    onClick={handleSaveInfo}
                                                    className="px-8 py-2.5 text-sm font-bold text-white bg-orange-500 hover:bg-orange-600 rounded-xl transition-all shadow-lg hover:shadow-orange-200 flex items-center gap-2"
                                                >
                                                    <Check className="h-4 w-4" /> 保存信息
                                                </button>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="mt-8 space-y-6">
                                            {!selectedItem.partNumber && (
                                                <div className="flex items-center gap-3 opacity-60">
                                                    <span className="text-xs font-bold text-gray-300 uppercase tracking-wider">订货号</span>
                                                    <span className="h-px w-12 bg-gray-200"></span>
                                                    <span className="text-sm text-gray-400 italic font-medium">未设置</span>
                                                </div>
                                            )}

                                            <div className="max-w-2xl">
                                                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">产品描述</h4>
                                                <div className="text-gray-600 text-sm leading-7 text-justify">
                                                    {selectedItem.description || (
                                                        <span className="text-gray-300 italic flex items-center gap-2 p-4 rounded-lg border border-dashed border-gray-200 bg-gray-50/50">
                                                            <div className="w-1.5 h-1.5 rounded-full bg-gray-300"></div>
                                                            该型号暂无详细描述信息...
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex shrink-0 border-b border-gray-200 bg-gray-50 px-6 overflow-x-auto no-scrollbar items-center">
                            {dynamicTabs.map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => { setActiveTab(tab.id); setPreviewFile(null); }}
                                    className={`relative flex items-center gap-2 px-6 py-3 border-b-2 text-sm font-medium transition-colors whitespace-nowrap group ${activeTab === tab.id
                                        ? 'border-orange-500 text-orange-600 bg-white'
                                        : 'border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                                        }`}
                                >
                                    <tab.icon className="h-4 w-4" />
                                    {tab.label}

                                    {/* Edit/Delete Buttons for Custom File Tabs */}
                                    {(tab as any).isCustomFileTab && (
                                        <div className="ml-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                                            <div
                                                onClick={(e) => handleEditCustomTab(e, tab.label)}
                                                className="p-1 rounded-full hover:bg-blue-100 text-gray-400 hover:text-blue-500"
                                                title="Edit Tab"
                                            >
                                                <Edit2 className="h-3 w-3" />
                                            </div>
                                            <div
                                                onClick={(e) => handleDeleteCustomTab(tab.label, e)}
                                                className="p-1 rounded-full hover:bg-red-100 text-gray-400 hover:text-red-500"
                                                title="Delete Tab"
                                            >
                                                <X className="h-3 w-3" />
                                            </div>
                                        </div>
                                    )}
                                </button>
                            ))}

                            {/* Add Tab Button */}
                            <div className="flex items-center ml-2 border-l border-gray-200 pl-2 h-8">
                                {isAddingTab ? (
                                    <div className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg p-1 h-8 shadow-sm">
                                        <div className="relative">
                                            <button
                                                onClick={() => setShowIconPicker(!showIconPicker)}
                                                className="p-1 hover:bg-gray-100 rounded flex items-center justify-center text-gray-500"
                                                title="Select Icon"
                                            >
                                                {(() => {
                                                    const SelectedIcon = TabIconMap[newTabIcon] || Folder;
                                                    return <SelectedIcon className="h-4 w-4" />;
                                                })()}
                                            </button>

                                            {showIconPicker && (
                                                <div className="absolute top-full left-0 mt-2 p-2 bg-white rounded-xl shadow-xl border border-gray-100 grid grid-cols-5 gap-2 w-64 z-50 animate-in fade-in zoom-in-95">
                                                    {TAB_ICON_OPTIONS.map(opt => {
                                                        const IconComp = opt.icon;
                                                        return (
                                                            <button
                                                                key={opt.id}
                                                                onClick={() => {
                                                                    setNewTabIcon(opt.id);
                                                                    setShowIconPicker(false);
                                                                }}
                                                                className={`p-2 rounded-lg flex flex-col items-center gap-1 transition-colors ${newTabIcon === opt.id ? 'bg-blue-50 text-blue-600' : 'hover:bg-gray-50 text-gray-600'}`}
                                                                title={opt.label}
                                                            >
                                                                <IconComp className="h-4 w-4" />
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                            {showIconPicker && (
                                                <div className="fixed inset-0 z-40" onClick={() => setShowIconPicker(false)} />
                                            )}
                                        </div>
                                        <input
                                            autoFocus
                                            type="text"
                                            value={newTabName}
                                            onChange={(e) => setNewTabName(e.target.value)}
                                            className="w-24 text-xs bg-transparent focus:outline-none px-1"
                                            placeholder="Name..."
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') handleAddCustomTab();
                                                if (e.key === 'Escape') setIsAddingTab(false);
                                            }}
                                        />
                                        <button onClick={handleAddCustomTab} className="p-1 hover:bg-green-50 text-gray-400 hover:text-green-600 rounded">
                                            <Check className="h-3 w-3" />
                                        </button>
                                        <button onClick={() => { setIsAddingTab(false); setNewTabName(''); }} className="p-1 hover:bg-red-50 text-gray-400 hover:text-red-600 rounded">
                                            <X className="h-3 w-3" />
                                        </button>
                                    </div>
                                ) : (
                                    <button
                                        onClick={() => {
                                            setIsAddingTab(true);
                                            setNewTabIcon('Folder');
                                        }}
                                        className="flex items-center gap-2 px-4 py-2 text-xs font-semibold text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-t-lg transition-colors ml-2"
                                    >
                                        <FolderPlus className="h-4 w-4" />
                                        添加
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Content Area */}
                        <div className="flex-grow p-6 overflow-y-auto bg-gray-50/50">
                            {/* Upload Section Header */}
                            {!activeTab.startsWith('comp_') && (
                                <div className="mb-6 flex justify-between items-center">
                                    <h3 className="text-lg font-semibold text-gray-800">{dynamicTabs.find(t => t.id === activeTab)?.label}列表</h3>
                                    <button
                                        onClick={() => setShowAssetPicker(true)}
                                        className="flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-md hover:bg-orange-600 cursor-pointer transition-colors shadow-sm"
                                    >
                                        <Plus className="h-4 w-4" />
                                        <span>从库中选择</span>
                                    </button>
                                </div>
                            )}


                            {/* Render logic based on tab type */}
                            {activeTab.startsWith('comp_') ? (
                                <div className="space-y-0">
                                    {activeComponents.map((comp) => {
                                        const isExpanded = expandedComponents.has(comp.id);
                                        return (
                                            <div key={comp.id} className="bg-white border-b border-gray-200">
                                                <button
                                                    onClick={() => {
                                                        const next = new Set(expandedComponents);
                                                        if (next.has(comp.id)) {
                                                            next.delete(comp.id);
                                                        } else {
                                                            next.add(comp.id);
                                                        }
                                                        setExpandedComponents(next);
                                                    }}
                                                    className="w-full bg-gray-50/80 px-6 py-3 font-bold text-gray-800 flex items-center justify-between hover:bg-gray-100 transition-colors"
                                                >
                                                    <div className="flex items-center gap-2">
                                                        {React.createElement(getComponentIcon(comp.icon), { className: "h-4 w-4 text-blue-500" })}
                                                        {comp.name}
                                                    </div>
                                                    {isExpanded ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
                                                </button>

                                                {isExpanded && (
                                                    <div>
                                                        {comp.imageUrl && (
                                                            <div className="p-6 pb-2">
                                                                <img src={comp.imageUrl} alt={comp.name} className="max-w-full h-auto rounded-lg border border-gray-100 shadow-sm mx-auto" />
                                                            </div>
                                                        )}
                                                        <div className="flex flex-col">
                                                            {comp.fields.map((field) => (
                                                                <div key={field.id} className="flex items-start px-6 py-3 border-b border-dashed border-gray-100 last:border-0 hover:bg-slate-50 transition-colors group">
                                                                    <div className="w-1/3 shrink-0 text-sm font-medium text-slate-400 pt-0.5 group-hover:text-slate-500 transition-colors">{field.key || '未命名属性'}</div>
                                                                    <div className="flex-1 grid grid-cols-3 gap-4">
                                                                        {(field.values || []).length > 0 ? (
                                                                            (field.values || []).map((val, idx) => (
                                                                                <div key={idx} className="text-sm font-semibold text-slate-700">{val}</div>
                                                                            ))
                                                                        ) : (
                                                                            <div className="text-gray-200 text-xs italic">Empty</div>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                    {activeComponents.length === 0 && (
                                        <div className="text-center py-12 text-gray-400">
                                            <p>该标签页下暂无组件，请点击右上角配置按钮添加。</p>
                                        </div>
                                    )}
                                </div>
                            ) : activeTab === 'bom' ? (
                                <div className="space-y-6">
                                    {/* BOM Files List */}
                                    <div className="flex flex-wrap gap-3">
                                        {currentFiles.map(file => (
                                            <div
                                                key={file.id}
                                                className={`flex items-center gap-3 px-4 py-3 rounded-xl border-2 cursor-pointer transition-all ${activeBomFileId === file.id
                                                    ? 'bg-teal-50 border-teal-500 shadow-md'
                                                    : 'bg-white border-gray-200 hover:border-teal-300 hover:shadow-sm'
                                                    }`}
                                                onClick={() => parseBomFile(file)}
                                            >
                                                <Table2 className={`h-5 w-5 ${activeBomFileId === file.id ? 'text-teal-600' : 'text-gray-400'}`} />
                                                <div className="flex-grow">
                                                    <div className="font-medium text-gray-800 text-sm">{file.name}</div>
                                                    <div className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB</div>
                                                </div>
                                                <div className="flex items-center">
                                                    {/* View in Asset Library */}
                                                    {(file as any).assetId && (
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); navigateToAsset((file as any).assetId); }}
                                                            className="text-green-500 hover:text-green-700 transition-colors p-1 mr-1"
                                                            title="在资产库中查看"
                                                        >
                                                            <FolderSearch className="h-4 w-4" />
                                                        </button>
                                                    )}
                                                    <a
                                                        href={file.url}
                                                        download={file.name}
                                                        className="text-gray-400 hover:text-orange-500 transition-colors p-1 mr-1"
                                                        onClick={(e) => e.stopPropagation()}
                                                        title="下载"
                                                    >
                                                        <Download className="h-4 w-4" />
                                                    </a>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); handleRemove(file.id); }}
                                                        className="text-gray-400 hover:text-red-500 transition-colors p-1"
                                                        title="删除"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {currentFiles.length === 0 && (
                                        <div className="text-center py-16 text-gray-400 bg-white rounded-xl border-2 border-dashed border-gray-200">
                                            <Table2 className="h-16 w-16 mx-auto text-gray-200 mb-4" />
                                            <p className="font-medium">暂无BOM文件</p>
                                            <p className="text-sm mt-1">点击右上角上传 Excel 或 CSV 格式的 BOM 清单</p>
                                        </div>
                                    )}

                                    {/* BOM Table Preview */}
                                    {bomData && (
                                        <div className="bg-white rounded-xl border border-gray-200 shadow-lg overflow-hidden">
                                            <div
                                                className="bg-gradient-to-r from-teal-600 to-teal-500 px-6 py-4 flex justify-between items-center cursor-pointer select-none group"
                                                onClick={() => setIsBomCollapsed(!isBomCollapsed)}
                                            >
                                                <h4 className="text-white font-bold text-lg flex items-center gap-2">
                                                    <Table2 className="h-5 w-5" />
                                                    BOM 物料清单预览
                                                    <span className="ml-2 transition-transform duration-200">
                                                        {isBomCollapsed ? <ChevronRight className="h-5 w-5 opacity-70" /> : <ChevronDown className="h-5 w-5 opacity-70" />}
                                                    </span>
                                                </h4>
                                                <div className="flex items-center gap-3">
                                                    <span className="text-teal-100 text-sm">{bomData.rows.length} 条记录</span>
                                                    <div className="text-teal-200 opacity-0 group-hover:opacity-100 transition-opacity text-xs">
                                                        {isBomCollapsed ? '点击展开' : '点击收起'}
                                                    </div>
                                                </div>
                                            </div>

                                            {!isBomCollapsed && (
                                                <div className="overflow-auto max-h-[500px] animate-in slide-in-from-top-2 duration-200">
                                                    <table className="w-full text-sm">
                                                        <thead className="bg-gray-50 sticky top-0 z-10">
                                                            <tr>
                                                                <th className="px-4 py-3 text-left font-bold text-gray-600 border-b border-gray-200 bg-gray-50">#</th>
                                                                {bomData.headers.map((header, idx) => (
                                                                    <th key={idx} className="px-4 py-3 text-left font-bold text-gray-600 border-b border-gray-200 bg-gray-50 whitespace-nowrap">
                                                                        {header || `列${idx + 1}`}
                                                                    </th>
                                                                ))}
                                                            </tr>
                                                        </thead>
                                                        <tbody>
                                                            {bomData.rows.map((row, rowIdx) => (
                                                                <tr key={rowIdx} className="hover:bg-teal-50/50 transition-colors border-b border-gray-100 last:border-b-0">
                                                                    <td className="px-4 py-3 text-gray-400 font-mono text-xs">{rowIdx + 1}</td>
                                                                    {bomData.headers.map((_, colIdx) => (
                                                                        <td key={colIdx} className="px-4 py-3 text-gray-700 whitespace-nowrap">
                                                                            {row[colIdx] || '-'}
                                                                        </td>
                                                                    ))}
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <>
                                    {/* Files Grid */}
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {currentFiles.map(file => (
                                            <div key={file.id} className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm hover:shadow-md transition-shadow group">
                                                <div className="flex items-start justify-between">
                                                    <div className="flex items-center gap-3 overflow-hidden">
                                                        <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                                                            {activeTab === '3d' ? <Box className="h-6 w-6" /> :
                                                                activeTab === '2d' ? <Image className="h-6 w-6" /> :
                                                                    <FileText className="h-6 w-6" />}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <h4 className="font-medium text-gray-900 truncate" title={file.name}>{file.name}</h4>
                                                            <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(1)} KB • {new Date(file.uploadDate).toLocaleDateString()}</p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        onClick={() => handleRemove(file.id)}
                                                        className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </button>
                                                </div>

                                                <div className="mt-4 pt-4 border-t border-gray-100 flex gap-2">
                                                    <button
                                                        onClick={() => setPreviewFile(file)}
                                                        className="flex-1 flex items-center justify-center gap-2 py-1.5 text-sm text-gray-700 bg-gray-50 hover:bg-gray-100 rounded border border-gray-200 transition-colors"
                                                    >
                                                        <Eye className="h-3 w-3" /> 预览
                                                    </button>
                                                    <a
                                                        href={file.url}
                                                        download={file.name}
                                                        className="flex-1 flex items-center justify-center gap-2 py-1.5 text-sm text-gray-700 bg-gray-50 hover:bg-gray-100 rounded border border-gray-200 transition-colors"
                                                        onClick={(e) => e.stopPropagation()}
                                                    >
                                                        <Download className="h-3 w-3" /> 下载
                                                    </a>
                                                    {/* View in Asset Library button - only for linked assets */}
                                                    {(file as any).assetId && (
                                                        <button
                                                            onClick={() => navigateToAsset((file as any).assetId)}
                                                            className="flex items-center justify-center gap-1 py-1.5 px-2 text-sm text-green-700 bg-green-50 hover:bg-green-100 rounded border border-green-200 transition-colors"
                                                            title="在资产库中查看"
                                                        >
                                                            <FolderSearch className="h-3 w-3" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    {currentFiles.length === 0 && (
                                        <div className="text-center py-12 text-gray-400 bg-white rounded-lg border border-dashed border-gray-300">
                                            <p>暂无文件，点击右上角上传</p>
                                        </div>
                                    )}
                                </>
                            )}

                            {/* Asset Picker Modal */}
                            <AssetPickerModal
                                isOpen={showAssetPicker}
                                onClose={() => setShowAssetPicker(false)}
                                onSelect={handleAssetSelect}
                            />

                            {/* Preview Modal */}
                            {previewFile && (
                                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-8 backdrop-blur-sm">
                                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[80vh] flex flex-col overflow-hidden">
                                        <div className="flex justify-between items-center p-4 border-b">
                                            <h3 className="font-semibold text-lg">{previewFile.name}</h3>
                                            <button onClick={() => setPreviewFile(null)} className="text-gray-500 hover:text-gray-700">✕</button>
                                        </div>
                                        <div className="flex-grow overflow-auto p-4 bg-gray-100 flex items-center justify-center">
                                            {renderFilePreview(previewFile)}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Custom Components Config Modal */}
                            {showComponentsModal && (
                                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-8 backdrop-blur-sm">
                                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                                        <div className="flex justify-between items-start p-8 border-b border-gray-100 bg-white">
                                            <div className="flex gap-4">
                                                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-inner">
                                                    <Cpu className="h-6 w-6" />
                                                </div>
                                                <div>
                                                    <h3 className="font-black text-2xl text-gray-900 tracking-tight">自定义组件配置</h3>
                                                    <p className="text-sm text-gray-400 font-medium mt-0.5">为 <span className="text-blue-600 font-bold">{selectedItem.generatedName}</span> 扩展技术参数与专属属性</p>
                                                </div>
                                            </div>
                                            <button onClick={() => setShowComponentsModal(false)} className="p-2 hover:bg-gray-100 rounded-xl text-gray-400 hover:text-gray-900 transition-all">
                                                <X className="h-7 w-7" />
                                            </button>
                                        </div>

                                        <div className="flex-grow flex overflow-hidden bg-gray-50/50">
                                            {/* Sidebar: Template Library */}
                                            <div className="w-72 border-r border-gray-200 bg-white overflow-y-auto flex flex-col">
                                                <div className="p-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/30">
                                                    <h4 className="font-bold text-xs text-gray-500 uppercase tracking-widest flex items-center gap-2">
                                                        <Library className="h-3.5 w-3.5" /> 模板库
                                                    </h4>
                                                    <span className="text-[10px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded-full font-bold">{templates.length}</span>
                                                </div>
                                                <div className="p-2 space-y-1">
                                                    {templates.length === 0 && (
                                                        <div className="text-center py-16 px-6">
                                                            <div className="w-12 h-12 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 border border-gray-100">
                                                                <Bookmark className="h-5 w-5 text-gray-300" />
                                                            </div>
                                                            <p className="text-xs font-bold text-gray-400">暂无组件模板</p>
                                                            <p className="text-[10px] text-gray-300 mt-2 leading-relaxed">您可以将配置好的组件保存为模板，以便在其他产品型号中快速复用。</p>
                                                        </div>
                                                    )}
                                                    {templates.map((tpl) => (
                                                        <div key={tpl.id} className="p-3 rounded-lg border border-gray-100 hover:border-blue-200 hover:bg-blue-50/30 transition-all group/tpl">
                                                            <div className="flex justify-between items-start mb-2">
                                                                <div className="font-bold text-sm text-gray-800 truncate flex-1">{tpl.name}</div>
                                                                <button
                                                                    onClick={() => deleteTemplate(tpl.id)}
                                                                    className="text-gray-300 hover:text-red-500 opacity-0 group-hover/tpl:opacity-100 transition-opacity"
                                                                >
                                                                    <Trash2 className="h-3 w-3" />
                                                                </button>
                                                            </div>
                                                            <div className="flex items-center gap-2 text-[10px] text-gray-400 mb-3">
                                                                <span>{tpl.fields.length} 个属性</span>
                                                                {tpl.tabName && <span className="px-1 bg-gray-100 rounded">#{tpl.tabName}</span>}
                                                            </div>
                                                            <div className="flex gap-2">
                                                                <button
                                                                    onClick={() => {
                                                                        const newComp: CustomComponent = {
                                                                            id: uuidv4(),
                                                                            name: tpl.name,
                                                                            fields: tpl.fields.map(f => ({ ...f, id: uuidv4() })),
                                                                            tabName: tpl.tabName,
                                                                            layout: tpl.layout,
                                                                            imageUrl: tpl.imageUrl
                                                                        };
                                                                        updateLibraryItem({ ...selectedItem, customComponents: [...(selectedItem.customComponents || []), newComp] }, true);
                                                                    }}
                                                                    className="flex-1 py-1.5 bg-blue-600 text-white rounded text-[10px] font-bold hover:bg-blue-700 shadow-sm"
                                                                >
                                                                    应用并添加
                                                                </button>
                                                                <button
                                                                    onClick={() => {
                                                                        updateTemplate({ ...tpl, isGlobal: !tpl.isGlobal });
                                                                    }}
                                                                    className={`p-1.5 rounded transition-colors ${tpl.isGlobal ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-400 hover:text-gray-600'}`}
                                                                    title={tpl.isGlobal ? "取消全局组件" : "设为全局组件 (自动添加到新产品)"}
                                                                >
                                                                    <Star className={`h-3.5 w-3.5 ${tpl.isGlobal ? 'fill-current' : ''}`} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            {/* Main Editor */}
                                            <div className="flex-1 overflow-y-auto p-10 space-y-8 bg-gray-50/30">

                                                {/* AI PDF Extraction Banner */}
                                                <div className="bg-white rounded-2xl border border-gray-200 p-6 relative overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                                                    {/* Subtle decoration */}
                                                    <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50/50 rounded-bl-full -mr-8 -mt-8 pointer-events-none"></div>

                                                    <div className="relative">
                                                        <div className="flex items-center gap-4 mb-5">
                                                            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-200">
                                                                <Sparkles className="h-5 w-5" />
                                                            </div>
                                                            <div className="flex-1">
                                                                <div className="flex items-center gap-2">
                                                                    <h4 className="font-bold text-gray-900 text-base">AI 智能识别</h4>
                                                                    <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-bold rounded border border-blue-100">
                                                                        {getAIProviderName()}
                                                                    </span>
                                                                </div>
                                                                <p className="text-xs text-gray-500 mt-0.5">上传 PDF 规格书，自动提取并生成组件参数</p>
                                                            </div>
                                                            <button
                                                                onClick={() => setShowAiSettings(true)}
                                                                className="p-2 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-900 transition-colors"
                                                                title="AI 设置"
                                                            >
                                                                <Settings className="h-5 w-5" />
                                                            </button>
                                                        </div>

                                                        <button
                                                            onClick={handleAiButtonClick}
                                                            disabled={isAiExtracting}
                                                            className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 group"
                                                        >
                                                            {isAiExtracting ? (
                                                                <>
                                                                    <Loader2 className="h-4 w-4 animate-spin text-blue-200" />
                                                                    <span className="text-white">正在分析 PDF...</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <FileText className="h-4 w-4 text-blue-200 group-hover:text-white transition-colors" />
                                                                    选择产品手册开始识别
                                                                </>
                                                            )}
                                                        </button>

                                                        {aiError && (
                                                            <div className="mt-3 p-3 bg-red-50 border border-red-100 rounded-lg text-red-600 text-xs font-medium flex items-start gap-2 animate-in fade-in slide-in-from-top-1">
                                                                <X className="h-4 w-4 shrink-0 mt-0.5" />
                                                                <span>{aiError}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>


                                                {selectedItem.customComponents?.map((comp, compIdx) => (
                                                    <div key={comp.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all overflow-hidden group">
                                                        <div className="bg-white px-6 py-5 border-b border-gray-50">
                                                            {/* Top Left Group: Icon + Tab Name */}
                                                            <div className="mb-4 flex items-center gap-3">
                                                                {/* Icon Selector */}
                                                                <div className="relative">
                                                                    <button
                                                                        onClick={() => setActiveIconPickerId(activeIconPickerId === comp.id ? null : comp.id)}
                                                                        className="w-8 h-8 rounded-lg bg-blue-50 text-blue-500 flex items-center justify-center border border-blue-100 shadow-sm hover:bg-blue-100 transition-colors"
                                                                    >
                                                                        {React.createElement(getComponentIcon(comp.icon), { className: "h-4 w-4" })}
                                                                    </button>
                                                                    {activeIconPickerId === comp.id && (
                                                                        <div className="absolute top-full left-0 mt-2 p-2 bg-white rounded-xl shadow-xl border border-gray-100 z-50 w-48 grid grid-cols-4 gap-2 animate-in fade-in zoom-in-95 duration-200">
                                                                            {ICON_OPTIONS.map((opt) => (
                                                                                <button
                                                                                    key={opt.id}
                                                                                    onClick={() => {
                                                                                        const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                        updatedComponents[compIdx].icon = opt.id;
                                                                                        updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                                        setActiveIconPickerId(null);
                                                                                    }}
                                                                                    className={`p-2 rounded-lg flex items-center justify-center hover:bg-gray-100 transition-colors ${comp.icon === opt.id ? 'bg-blue-50 text-blue-600' : 'text-gray-500'}`}
                                                                                    title={opt.id}
                                                                                >
                                                                                    <opt.icon className="h-4 w-4" />
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Tab Name Input */}
                                                                <div className="flex items-center gap-2 group/tabname">
                                                                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest group-hover/tabname:text-blue-500 transition-colors">标签:</span>
                                                                    <BufferedInput
                                                                        className="text-xs font-bold text-gray-600 focus:text-blue-700 bg-transparent focus:bg-blue-50 focus:outline-none rounded px-2 py-1 transition-all w-40 placeholder:text-gray-300"
                                                                        value={comp.tabName || ''}
                                                                        placeholder="未命名标签"
                                                                        onSave={(val) => {
                                                                            const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                            updatedComponents[compIdx].tabName = val;
                                                                            updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                        }}
                                                                    />
                                                                </div>
                                                            </div>

                                                            <div className="flex items-center gap-4">
                                                                {/* Move Controls */}
                                                                <div className="flex flex-col gap-1 pr-2 border-r border-gray-100">
                                                                    <button
                                                                        onClick={() => {
                                                                            if (compIdx === 0) return;
                                                                            const updated = [...(selectedItem.customComponents || [])];
                                                                            [updated[compIdx - 1], updated[compIdx]] = [updated[compIdx], updated[compIdx - 1]];
                                                                            updateLibraryItem({ ...selectedItem, customComponents: updated }, true);
                                                                        }}
                                                                        disabled={compIdx === 0}
                                                                        className="p-1 text-gray-300 hover:text-blue-600 disabled:opacity-20 transition-colors"
                                                                    >
                                                                        <ArrowUp className="h-3.5 w-3.5" />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => {
                                                                            if (compIdx === (selectedItem.customComponents?.length || 0) - 1) return;
                                                                            const updated = [...(selectedItem.customComponents || [])];
                                                                            [updated[compIdx], updated[compIdx + 1]] = [updated[compIdx + 1], updated[compIdx]];
                                                                            updateLibraryItem({ ...selectedItem, customComponents: updated }, true);
                                                                        }}
                                                                        disabled={compIdx === (selectedItem.customComponents?.length || 0) - 1}
                                                                        className="p-1 text-gray-300 hover:text-blue-600 disabled:opacity-20 transition-colors"
                                                                    >
                                                                        <ArrowDown className="h-3.5 w-3.5" />
                                                                    </button>
                                                                </div>



                                                                <div className="flex-1">
                                                                    <div className="flex-1">
                                                                        <BufferedInput
                                                                            className="font-black text-lg text-gray-900 bg-transparent focus:bg-gray-50 focus:outline-none focus:ring-0 rounded px-2 py-1 transition-all w-full placeholder:text-gray-300"
                                                                            value={comp.name}
                                                                            placeholder="例如：电气参数组件"
                                                                            onSave={(val) => {
                                                                                const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                updatedComponents[compIdx].name = val;
                                                                                updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                            }}
                                                                        />
                                                                    </div>
                                                                </div>



                                                                {/* Layout Toggle */}
                                                                <div className="flex bg-gray-50 p-1 rounded-xl">
                                                                    {[
                                                                        { id: '1-col', icon: LayoutList, title: '单列' },
                                                                        { id: '2-col', icon: LayoutGrid, title: '双列' },
                                                                        { id: '3-col', icon: Columns3, title: '三列' }
                                                                    ].map(opt => (
                                                                        <button
                                                                            key={opt.id}
                                                                            onClick={() => {
                                                                                const updated = [...(selectedItem.customComponents || [])];
                                                                                updated[compIdx].layout = opt.id as any;
                                                                                updateLibraryItem({ ...selectedItem, customComponents: updated }, true);
                                                                            }}
                                                                            className={`p-2 rounded-lg transition-all ${comp.layout === opt.id || (!comp.layout && opt.id === '3-col') ? 'bg-white shadow-sm text-blue-600' : 'text-gray-400 hover:text-gray-600'}`}
                                                                            title={opt.title}
                                                                        >
                                                                            <opt.icon className="h-4 w-4" />
                                                                        </button>
                                                                    ))}
                                                                </div>

                                                                {/* Main Actions */}
                                                                <div className="flex items-center gap-1 border-l border-gray-100 pl-4">
                                                                    <label
                                                                        className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all cursor-pointer"
                                                                        title={comp.imageUrl ? '更换图纸' : '上传图纸'}
                                                                    >
                                                                        <ImageIcon className="h-5 w-5" />
                                                                        <input
                                                                            type="file"
                                                                            className="hidden"
                                                                            accept="image/*"
                                                                            onChange={(e) => {
                                                                                const file = e.target.files?.[0];
                                                                                if (!file) return;
                                                                                const reader = new FileReader();
                                                                                reader.onload = (event) => {
                                                                                    const updated = [...(selectedItem.customComponents || [])];
                                                                                    updated[compIdx].imageUrl = event.target?.result as string;
                                                                                    updateLibraryItem({ ...selectedItem, customComponents: updated }, true);
                                                                                };
                                                                                reader.readAsDataURL(file);
                                                                            }}
                                                                        />
                                                                    </label>
                                                                    <button
                                                                        onClick={() => {
                                                                            addTemplate({
                                                                                id: uuidv4(),
                                                                                name: comp.name,
                                                                                fields: comp.fields,
                                                                                tabName: comp.tabName,
                                                                                layout: comp.layout,
                                                                                imageUrl: comp.imageUrl
                                                                            });
                                                                        }}
                                                                        className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-xl transition-all"
                                                                        title="另存为模板"
                                                                    >
                                                                        <Save className="h-5 w-5" />
                                                                    </button>
                                                                    <button
                                                                        onClick={() => {
                                                                            const updatedComponents = selectedItem.customComponents?.filter(c => c.id !== comp.id);
                                                                            updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                        }}
                                                                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                                                                        title="删除此组件"
                                                                    >
                                                                        <Trash2 className="h-5 w-5" />
                                                                    </button>
                                                                </div>
                                                            </div>


                                                        </div>

                                                        <div className="p-8 space-y-6">
                                                            {comp.imageUrl && (
                                                                <div className="relative group/imgpreview inline-block mx-auto max-w-full">
                                                                    <img src={comp.imageUrl} alt="Preview" className="max-h-56 rounded-2xl border-4 border-white shadow-xl mx-auto" />
                                                                    <button
                                                                        onClick={() => {
                                                                            const updated = [...(selectedItem.customComponents || [])];
                                                                            delete updated[compIdx].imageUrl;
                                                                            updateLibraryItem({ ...selectedItem, customComponents: updated }, true);
                                                                        }}
                                                                        className="absolute -top-3 -right-3 p-2 bg-red-500 text-white rounded-xl opacity-0 group-hover/imgpreview:opacity-100 transition-all shadow-lg transform hover:scale-110 active:scale-95"
                                                                    >
                                                                        <X className="h-4 w-4" />
                                                                    </button>
                                                                </div>
                                                            )}

                                                            <div className="grid grid-cols-1 gap-2">
                                                                {/* Fields Header */}
                                                                <div className="flex items-center gap-4 px-2 mb-2">
                                                                    <div className="w-6 shrink-0"></div>
                                                                    <div className="flex-1 grid grid-cols-2 gap-4">
                                                                        <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">属性键名 (Key)</div>
                                                                        <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">属性内容 (Value)</div>
                                                                    </div>
                                                                    <div className="w-8 shrink-0"></div>
                                                                </div>

                                                                {comp.fields.map((field, fieldIdx) => (
                                                                    <div key={field.id} className="flex gap-4 items-center group/field p-2 rounded-xl hover:bg-gray-50 transition-colors">
                                                                        {/* Sort Controls */}
                                                                        <div className="w-6 shrink-0 flex flex-col items-center opacity-0 group-hover/field:opacity-100 transition-opacity">
                                                                            <button
                                                                                onClick={() => {
                                                                                    if (fieldIdx === 0) return;
                                                                                    const updated = [...(selectedItem.customComponents || [])];
                                                                                    const fields = [...updated[compIdx].fields];
                                                                                    [fields[fieldIdx - 1], fields[fieldIdx]] = [fields[fieldIdx], fields[fieldIdx - 1]];
                                                                                    updated[compIdx].fields = fields;
                                                                                    updateLibraryItem({ ...selectedItem, customComponents: updated }, true);
                                                                                }}
                                                                                disabled={fieldIdx === 0}
                                                                                className="text-gray-300 hover:text-blue-500 disabled:opacity-0 transition-colors"
                                                                            >
                                                                                <ArrowUp className="h-3.5 w-3.5" />
                                                                            </button>
                                                                            <button
                                                                                onClick={() => {
                                                                                    if (fieldIdx === comp.fields.length - 1) return;
                                                                                    const updated = [...(selectedItem.customComponents || [])];
                                                                                    const fields = [...updated[compIdx].fields];
                                                                                    [fields[fieldIdx], fields[fieldIdx + 1]] = [fields[fieldIdx + 1], fields[fieldIdx]];
                                                                                    updated[compIdx].fields = fields;
                                                                                    updateLibraryItem({ ...selectedItem, customComponents: updated }, true);
                                                                                }}
                                                                                disabled={fieldIdx === comp.fields.length - 1}
                                                                                className="text-gray-300 hover:text-blue-500 disabled:opacity-0 transition-colors"
                                                                            >
                                                                                <ArrowDown className="h-3.5 w-3.5" />
                                                                            </button>
                                                                        </div>

                                                                        <div className="flex-1 grid grid-cols-2 gap-4">
                                                                            <div>
                                                                                <BufferedInput
                                                                                    placeholder="例如：额定电压"
                                                                                    className="w-full text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg px-3 py-1.5 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 focus:outline-none transition-all placeholder:text-gray-300"
                                                                                    value={field.key}
                                                                                    onSave={(val) => {
                                                                                        const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                        updatedComponents[compIdx].fields[fieldIdx].key = val;
                                                                                        updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                                    }}
                                                                                />
                                                                            </div>
                                                                            <div className="flex flex-col gap-2">
                                                                                {(field.values || []).map((val, valIdx) => (
                                                                                    <div key={valIdx} className="relative group/value flex items-center">
                                                                                        <BufferedInput
                                                                                            placeholder="例如：24V DC"
                                                                                            className="w-full text-xs font-medium text-gray-700 bg-white border border-gray-200 rounded-lg px-3 py-1.5 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/5 focus:outline-none transition-all placeholder:text-gray-300"
                                                                                            value={val}
                                                                                            onSave={(newVal) => {
                                                                                                const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                                if (!updatedComponents[compIdx].fields[fieldIdx].values) {
                                                                                                    updatedComponents[compIdx].fields[fieldIdx].values = [''];
                                                                                                }
                                                                                                updatedComponents[compIdx].fields[fieldIdx].values[valIdx] = newVal;
                                                                                                updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                                            }}
                                                                                        />
                                                                                        {(field.values?.length > 1) && (
                                                                                            <button
                                                                                                onClick={() => {
                                                                                                    const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                                    updatedComponents[compIdx].fields[fieldIdx].values.splice(valIdx, 1);
                                                                                                    updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                                                }}
                                                                                                className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover/value:opacity-100 text-gray-300 hover:text-red-500 transition-colors"
                                                                                            >
                                                                                                <X className="h-3 w-3" />
                                                                                            </button>
                                                                                        )}
                                                                                    </div>
                                                                                ))}
                                                                                <button
                                                                                    onClick={() => {
                                                                                        const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                        if (!updatedComponents[compIdx].fields[fieldIdx].values) {
                                                                                            updatedComponents[compIdx].fields[fieldIdx].values = [];
                                                                                        }
                                                                                        updatedComponents[compIdx].fields[fieldIdx].values.push('');
                                                                                        updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                                    }}
                                                                                    className="self-start text-[10px] items-center flex gap-1 text-blue-500 hover:text-blue-700 font-bold px-1 mt-1 opacity-50 hover:opacity-100 transition-opacity"
                                                                                >
                                                                                    <Plus className="h-3 w-3" /> 添加值
                                                                                </button>
                                                                            </div>
                                                                        </div>

                                                                        {/* Delete Button */}
                                                                        <div className="w-8 shrink-0 flex justify-center">
                                                                            <button
                                                                                onClick={() => {
                                                                                    const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                                    updatedComponents[compIdx].fields = updatedComponents[compIdx].fields.filter(f => f.id !== field.id);
                                                                                    updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                                }}
                                                                                className="opacity-0 group-hover/field:opacity-100 text-gray-300 hover:text-red-500 transition-all p-2 bg-transparent hover:bg-red-50 rounded-xl"
                                                                            >
                                                                                <X className="h-4 w-4" />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>

                                                            <button
                                                                onClick={() => {
                                                                    const updatedComponents = [...(selectedItem.customComponents || [])];
                                                                    updatedComponents[compIdx].fields.push({ id: uuidv4(), key: '', values: [''] });
                                                                    updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                                }}
                                                                className="mt-6 flex items-center justify-center gap-2 w-full py-3 bg-gray-50 border border-gray-100 rounded-xl text-xs font-black text-blue-600 hover:bg-blue-50 hover:border-blue-200 transition-all uppercase tracking-widest shadow-sm"
                                                            >
                                                                <Plus className="h-4 w-4" /> 添加配置项
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}

                                                <button
                                                    onClick={() => {
                                                        const newComponent: CustomComponent = {
                                                            id: uuidv4(),
                                                            name: '新组件模块',
                                                            fields: [{ id: uuidv4(), key: '参数名', values: ['参数值'] }],
                                                            tabName: '技术参数'
                                                        };
                                                        const updatedComponents = [...(selectedItem.customComponents || []), newComponent];
                                                        updateLibraryItem({ ...selectedItem, customComponents: updatedComponents }, true);
                                                    }}
                                                    className="w-full py-10 border-2 border-dashed border-gray-200 rounded-2xl text-gray-300 font-black hover:border-blue-400 hover:text-blue-500 hover:bg-white hover:shadow-xl hover:shadow-blue-500/5 transition-all flex flex-col items-center gap-4 group/add"
                                                >
                                                    <div className="w-16 h-16 rounded-full bg-gray-50 text-gray-300 flex items-center justify-center group-hover/add:bg-blue-50 group-hover/add:text-blue-500 transition-colors">
                                                        <Plus className="h-10 w-10" />
                                                    </div>
                                                    <div className="text-center">
                                                        <span className="text-sm uppercase tracking-[0.2em]">创建新的配置模块</span>
                                                        <p className="text-[10px] font-medium mt-1 opacity-60">点击开始定义您的专属参数</p>
                                                    </div>
                                                </button>
                                            </div>
                                        </div>

                                        <div className="p-4 border-t border-gray-100 bg-white flex justify-end">
                                            <button
                                                onClick={() => setShowComponentsModal(false)}
                                                className="px-6 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 font-medium transition-colors shadow-lg hover:shadow-xl transform active:scale-95"
                                            >
                                                完成配置
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Image Cropper Modal */}
                            {isCropping && imageSrc && (
                                <div className="fixed inset-0 bg-black/80 z-[70] flex flex-col animate-in fade-in duration-200">
                                    <div className="flex-1 relative bg-black/20" style={{ backgroundImage: 'linear-gradient(45deg, #ccc 25%, transparent 25%), linear-gradient(-45deg, #ccc 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #ccc 75%), linear-gradient(-45deg, transparent 75%, #ccc 75%)', backgroundSize: '20px 20px', backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px' }}>
                                        <Cropper
                                            image={imageSrc}
                                            crop={crop}
                                            zoom={zoom}
                                            rotation={rotation}
                                            aspect={aspect}
                                            onCropChange={setCrop}
                                            onCropComplete={onCropComplete}
                                            onZoomChange={setZoom}
                                            onRotationChange={setRotation}
                                            restrictPosition={false}
                                            objectFit="contain"
                                        />
                                    </div>
                                    <div className="bg-white px-8 py-6 flex flex-col gap-6 border-t border-gray-100 z-50">
                                        <div className="flex gap-8">
                                            <div className="flex-1 max-w-xs">
                                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">缩放 (Zoom)</label>
                                                <input
                                                    type="range"
                                                    value={zoom}
                                                    min={0.1}
                                                    max={3}
                                                    step={0.1}
                                                    aria-labelledby="Zoom"
                                                    onChange={(e) => setZoom(Number(e.target.value))}
                                                    className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-orange-500"
                                                />
                                            </div>
                                            <div className="flex-1 max-w-xs">
                                                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2 block">旋转 (Rotation)</label>
                                                <input
                                                    type="range"
                                                    value={rotation}
                                                    min={0}
                                                    max={360}
                                                    step={1}
                                                    aria-labelledby="Rotation"
                                                    onChange={(e) => setRotation(Number(e.target.value))}
                                                    className="w-full h-1 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-500"
                                                />
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between">
                                            <div className="flex gap-2">
                                                {[1, 4 / 3, 16 / 9, 2 / 3].map((ratio) => (
                                                    <button
                                                        key={ratio}
                                                        onClick={() => setAspect(ratio)}
                                                        className={`px-3 py-1.5 rounded text-xs font-bold transition-colors ${aspect === ratio ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
                                                    >
                                                        {ratio === 1 ? '1:1' : ratio === 4 / 3 ? '4:3' : ratio === 16 / 9 ? '16:9' : '2:3'}
                                                    </button>
                                                ))}
                                            </div>

                                            <div className="flex gap-3">
                                                <button
                                                    onClick={() => { setIsCropping(false); setImageSrc(null); }}
                                                    className="px-6 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-bold hover:bg-gray-100 transition-colors"
                                                >
                                                    取消
                                                </button>
                                                <button
                                                    onClick={handleCropConfirm}
                                                    className="px-6 py-2.5 rounded-xl bg-orange-500 text-white font-bold hover:bg-orange-600 shadow-lg hover:shadow-orange-200 transition-all active:scale-95"
                                                >
                                                    确认裁剪
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Report Modal */}
                            {showReportModal && selectedItem && (
                                <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm animate-in fade-in">
                                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                                        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-white">
                                            <div className="flex items-center gap-2">
                                                <Printer className="w-5 h-5 text-orange-500" />
                                                <h3 className="text-lg font-bold text-gray-800">产品规格报告 - {selectedItem.generatedName}</h3>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    onClick={() => setShowReportSettings(true)}
                                                    className="px-4 py-2 bg-white text-gray-700 border border-gray-200 rounded-xl hover:bg-gray-50 transition-all text-sm font-semibold flex items-center gap-2 shadow-sm"
                                                >
                                                    <Settings className="w-4 h-4" /> 设置
                                                </button>
                                                <div className="relative group">
                                                    <button
                                                        className="px-4 py-2 bg-blue-500 text-white rounded-xl hover:bg-blue-600 transition-all text-sm font-semibold flex items-center gap-2 shadow-lg hover:shadow-blue-200 active:scale-95"
                                                    >
                                                        <Download className="w-4 h-4" /> 导出
                                                        <ChevronDown className="w-3 h-3" />
                                                    </button>
                                                    <div className="absolute right-0 top-full mt-1 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 min-w-[160px]">
                                                        {/* PDF Export - Direct Download */}
                                                        <button
                                                            onClick={async () => {
                                                                const element = reportRef.current;
                                                                if (element) {
                                                                    await document.fonts.ready;
                                                                    const opt = {
                                                                        margin: [10, 10, 10, 10] as [number, number, number, number],
                                                                        filename: `${selectedItem?.generatedName || selectedItem?.productName || '产品'}_规格报告.pdf`,
                                                                        image: { type: 'png' as const, quality: 1 },
                                                                        html2canvas: {
                                                                            scale: 2,
                                                                            useCORS: true,
                                                                            logging: false,
                                                                            letterRendering: true,
                                                                            backgroundColor: '#ffffff'
                                                                        },
                                                                        jsPDF: { unit: 'mm' as const, format: 'a4' as const, orientation: 'portrait' as const },
                                                                        pagebreak: { mode: 'css' as const, avoid: '.avoid-break' }
                                                                    };
                                                                    await html2pdf().set(opt).from(element).save();
                                                                }
                                                            }}
                                                            className="w-full px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-blue-50 hover:text-blue-600 flex items-center gap-3 transition-colors"
                                                        >
                                                            <FileText className="w-4 h-4" /> 导出为 PDF
                                                        </button>

                                                        {/* Print - Opens Print Dialog */}
                                                        <button
                                                            onClick={() => handlePrintPdf()}
                                                            className="w-full px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-purple-50 hover:text-purple-600 flex items-center gap-3 transition-colors border-t border-gray-50"
                                                        >
                                                            <Printer className="w-4 h-4" /> 打印
                                                        </button>

                                                        {/* Image Export */}
                                                        <button
                                                            onClick={async () => {
                                                                const element = reportRef.current;
                                                                if (element) {
                                                                    await document.fonts.ready;
                                                                    const originalHeight = element.style.height;
                                                                    const originalMaxHeight = element.style.maxHeight;
                                                                    const originalOverflow = element.style.overflow;
                                                                    element.style.height = 'auto';
                                                                    element.style.maxHeight = 'none';
                                                                    element.style.overflow = 'visible';
                                                                    const html2canvas = (await import('html2canvas')).default;
                                                                    const canvas = await html2canvas(element, {
                                                                        scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff',
                                                                        windowHeight: element.scrollHeight, height: element.scrollHeight
                                                                    });
                                                                    element.style.height = originalHeight;
                                                                    element.style.maxHeight = originalMaxHeight;
                                                                    element.style.overflow = originalOverflow;
                                                                    canvas.toBlob((blob) => {
                                                                        if (blob) {
                                                                            const url = URL.createObjectURL(blob);
                                                                            const link = document.createElement('a');
                                                                            link.href = url;
                                                                            link.download = `${selectedItem?.generatedName || selectedItem?.productName || '产品'}_规格报告.png`;
                                                                            document.body.appendChild(link);
                                                                            link.click();
                                                                            document.body.removeChild(link);
                                                                            URL.revokeObjectURL(url);
                                                                        }
                                                                    }, 'image/png', 1);
                                                                }
                                                            }}
                                                            className="w-full px-4 py-3 text-left text-sm font-medium text-gray-700 hover:bg-green-50 hover:text-green-600 flex items-center gap-3 transition-colors border-t border-gray-50"
                                                        >
                                                            <ImageIcon className="w-4 h-4" /> 导出为图片
                                                        </button>
                                                    </div>
                                                </div>
                                                <button onClick={() => setShowReportModal(false)} className="p-2 text-gray-400 hover:bg-gray-100 rounded-xl transition-colors">
                                                    <X className="w-6 h-6" />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Report Settings Modal */}
                                        {showReportSettings && (
                                            <div className="absolute inset-0 z-[60] flex items-center justify-center bg-black/20 backdrop-blur-sm">
                                                <div className="bg-white rounded-2xl shadow-2xl p-6 w-96 border border-gray-100 animate-in fade-in zoom-in duration-200">
                                                    <div className="flex items-center justify-between mb-6">
                                                        <h3 className="text-lg font-bold text-gray-900">报告设置 / Settings</h3>
                                                        <button onClick={() => setShowReportSettings(false)} className="p-1 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600">
                                                            <X className="w-5 h-5" />
                                                        </button>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <div>
                                                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Prepared By</label>
                                                            <input
                                                                type="text"
                                                                value={reportPreparedBy}
                                                                onChange={(e) => setReportPreparedBy(e.target.value)}
                                                                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 focus:outline-none"
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Authenticated By</label>
                                                            <input
                                                                type="text"
                                                                value={reportAuthenticatedBy}
                                                                onChange={(e) => setReportAuthenticatedBy(e.target.value)}
                                                                className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm font-bold text-gray-900 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 focus:outline-none"
                                                            />
                                                        </div>
                                                    </div>
                                                    <div className="mt-6 pt-6 border-t border-gray-100 flex justify-end">
                                                        <button
                                                            onClick={() => setShowReportSettings(false)}
                                                            className="px-6 py-2 bg-gray-900 text-white rounded-xl text-sm font-bold hover:bg-black transition-colors"
                                                        >
                                                            Done
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}

                                        <div ref={reportRef} id="printable-report" className="flex-1 overflow-y-auto p-6 bg-white print:p-0">
                                            <style>{`
                                                @media print {
                                                    @page {
                                                        margin: 15mm;
                                                    }
                                                    body * { visibility: hidden; }
                                                    #printable-report, #printable-report * { 
                                                        visibility: visible;
                                                        -webkit-print-color-adjust: exact !important;
                                                        print-color-adjust: exact !important;
                                                        color-adjust: exact !important;
                                                    }
                                                    #printable-report { 
                                                        position: absolute; 
                                                        left: 0; 
                                                        top: 0; 
                                                        width: 100%; 
                                                        padding: 0;
                                                        background: white !important;
                                                    }
                                                }
                                                .avoid-break {
                                                    page-break-inside: avoid !important;
                                                    break-inside: avoid !important;
                                                }
                                                .break-before {
                                                    page-break-before: always !important;
                                                    break-before: page !important;
                                                }
                                            `}</style>

                                            <div className="max-w-3xl mx-auto space-y-12">
                                                {/* Header with Background Branding */}
                                                <div className="relative border-b-8 border-orange-500 pb-4 flex justify-between items-end">
                                                    <div className="absolute -top-10 -left-10 text-[120px] font-black text-gray-50 opacity-[0.03] select-none pointer-events-none uppercase tracking-tighter -rotate-12">
                                                        OFFICIAL
                                                    </div>
                                                    <div className="relative">

                                                        <h1 className="text-3xl font-black text-gray-900 tracking-tighter leading-none">{selectedItem.productName}</h1>
                                                    </div>
                                                </div>

                                                {/* Main Info Grid */}
                                                <div className="grid grid-cols-5 gap-12 items-start">
                                                    <div className="col-span-3 space-y-10">
                                                        <div>
                                                            <h4 className="text-[12px] font-black text-orange-500 uppercase tracking-[0.25em] mb-6 flex items-center gap-4">
                                                                <span>Core Specifications / 核心规格</span>
                                                                <span className="flex-1 h-[2px] bg-slate-200"></span>
                                                            </h4>
                                                            <dl className="grid grid-cols-1 gap-6">
                                                                <div className="flex items-center justify-between group">
                                                                    <dt className="text-gray-400 text-[10px] font-black uppercase tracking-widest group-hover:text-orange-500 transition-colors">Part Number / 零件号</dt>
                                                                    <dd className="font-mono font-black text-gray-900 border-b border-gray-200 pb-1 min-w-[120px] text-right">{selectedItem.partNumber || 'N/A'}</dd>
                                                                </div>
                                                                <div className="flex items-center justify-between group">
                                                                    <dt className="text-gray-400 text-[10px] font-black uppercase tracking-widest group-hover:text-orange-500 transition-colors">Product Model / 产品型号</dt>
                                                                    <dd className="font-black text-gray-900 border-b border-gray-200 pb-1 min-w-[120px] text-right">{selectedItem.generatedName || 'N/A'}</dd>
                                                                </div>
                                                                <div className="flex items-center justify-between group">
                                                                    <dt className="text-gray-400 text-[10px] font-black uppercase tracking-widest group-hover:text-orange-500 transition-colors">Origin/Brand / 品牌</dt>
                                                                    <dd className="font-black text-gray-900 border-b border-gray-200 pb-1 min-w-[120px] text-right">{selectedItem.brand}</dd>
                                                                </div>
                                                            </dl>
                                                        </div>
                                                        <div>
                                                            <h4 className="text-[12px] font-black text-orange-500 uppercase tracking-[0.25em] mb-6 flex items-center gap-4">
                                                                <span>Abstract / 产品概述</span>
                                                                <span className="flex-1 h-[2px] bg-slate-200"></span>
                                                            </h4>
                                                            <p className="text-sm text-gray-600 leading-[1.8] font-medium">
                                                                {selectedItem.description || 'This document presents the detailed technical specifications and assembly configurations for the specified automotive hardware module. All parameters listed are measured under standard laboratory conditions.'}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="col-span-2 space-y-8">
                                                        {mainImageUrl && (
                                                            <div className="aspect-[4/3] flex items-center justify-center relative overflow-hidden group bg-white">
                                                                <img src={mainImageUrl} alt="Product" className="max-w-full max-h-full object-contain transform transition-transform group-hover:scale-105" />
                                                            </div>
                                                        )}


                                                    </div>
                                                </div>

                                                {selectedItem.customComponents && selectedItem.customComponents.length > 0 && (
                                                    <div className="space-y-6 pt-8">
                                                        <div className="flex items-center gap-4">
                                                            <h4 className="text-[12px] font-black text-orange-500 uppercase tracking-[0.3em] whitespace-nowrap">Technical breakdown / 技术细节分解</h4>
                                                            <div className="flex-1 h-[2px] bg-slate-200"></div>
                                                        </div>

                                                        {selectedItem.customComponents.map((comp) => (
                                                            <div key={comp.id} className="relative pb-4 last:pb-0 avoid-break">
                                                                <div className="flex items-start gap-4">
                                                                    <div className="flex-1 space-y-4">
                                                                        <div className="flex items-center gap-4">
                                                                            <div className="w-10 h-10 flex items-center justify-center">
                                                                                {(() => {
                                                                                    // 1. User selected icon for this component
                                                                                    if (comp.icon && iconMap[comp.icon as keyof typeof iconMap]) {
                                                                                        const IconComp = iconMap[comp.icon as keyof typeof iconMap];
                                                                                        return <IconComp className="w-8 h-8 text-gray-900" />;
                                                                                    }
                                                                                    // 2. Fallback to tab default
                                                                                    const TabIcon = dynamicTabs.find(t => t.label === comp.tabName)?.icon;
                                                                                    if (TabIcon) return <TabIcon className="w-8 h-8 text-gray-900" />;

                                                                                    // 3. Fallback generic
                                                                                    return <Cpu className="w-8 h-8 text-gray-900" />;
                                                                                })()}
                                                                            </div>
                                                                            <div>
                                                                                <h5 className="text-lg font-black text-gray-900 tracking-tight">{comp.name}</h5>
                                                                                <div className="flex items-center gap-2 mt-0.5">
                                                                                    <span className="text-[9px] text-orange-600 font-black uppercase tracking-widest">{comp.tabName}</span>
                                                                                    <span className="w-0.5 h-0.5 bg-gray-300 rounded-full"></span>
                                                                                    <span className="text-[9px] text-gray-400 font-bold uppercase tracking-widest leading-none">Modules/Spec Group / 模块规格组</span>
                                                                                </div>
                                                                            </div>
                                                                        </div>

                                                                        <div className={`grid gap-x-8 gap-y-2 relative z-10 pl-[3.5rem] ${comp.layout === '3-col' ? 'grid-cols-3' :
                                                                            comp.layout === '2-col' ? 'grid-cols-2' :
                                                                                'grid-cols-1'
                                                                            }`}>
                                                                            {comp.fields.map(f => (
                                                                                <div key={f.id} className="group/fielditem flex items-baseline gap-4 border-b border-gray-100 pb-1.5">
                                                                                    <div className="w-28 text-xs text-gray-600 font-medium text-left shrink-0 leading-[1.8]">
                                                                                        {f.key || 'Parameter'}
                                                                                    </div>
                                                                                    <div className="flex-1 flex items-center text-xs text-gray-600 leading-[1.8] font-medium pl-8">
                                                                                        {(f.values && f.values.length > 0) ? f.values.map((val, i) => (
                                                                                            <div key={i} className="flex-1">
                                                                                                {val}
                                                                                            </div>
                                                                                        )) : '-'}
                                                                                    </div>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    </div>

                                                                    {comp.imageUrl && (
                                                                        <div className="w-[30%] shrink-0">
                                                                            <div className="rounded-3xl overflow-hidden shadow-2xl border-8 border-white bg-slate-50 relative group">
                                                                                <div className="absolute inset-0 bg-gradient-to-tr from-slate-900/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                                                                                <img src={comp.imageUrl} alt={comp.name} className="w-full h-auto object-cover" />
                                                                            </div>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                <div className="absolute -left-12 -right-12 bottom-0 h-px bg-slate-100/50 print:bg-slate-50"></div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                {/* BOM Section (If exists) */}
                                                {bomData && (
                                                    <div className="space-y-6 pt-4">
                                                        <h4 className="text-[10px] font-black text-orange-500 uppercase tracking-[0.2em]">Bill of Materials / 物料清单 (BOM)</h4>
                                                        <div className="overflow-hidden border border-gray-100 rounded-2xl shadow-sm">
                                                            <table className="w-full text-[10px] text-left">
                                                                <thead className="bg-slate-900 text-white">
                                                                    <tr>
                                                                        {bomData.headers.slice(0, 5).map((h, i) => (
                                                                            <th key={i} className="px-4 py-3 font-bold uppercase tracking-wider">{h}</th>
                                                                        ))}
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {bomData.rows.slice(0, 15).map((row, i) => (
                                                                        <tr key={i} className="border-b border-gray-50 last:border-0 hover:bg-slate-50 transition-colors">
                                                                            {row.slice(0, 5).map((cell, j) => (
                                                                                <td key={j} className="px-4 py-3 text-gray-700 font-medium">{cell}</td>
                                                                            ))}
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                            {bomData.rows.length > 15 && (
                                                                <div className="p-3 text-center text-[10px] text-gray-400 font-bold bg-slate-50 uppercase tracking-[0.3em]">... See Attached full BOM for all {bomData.rows.length} items ...</div>
                                                            )}
                                                        </div>
                                                    </div>
                                                )}

                                                {/* Signature & Approval Section */}
                                                <div className="grid grid-cols-2 gap-6 pt-4">
                                                    <div className="space-y-2">
                                                        <div className="border-b-2 border-slate-900 w-full h-14 relative">
                                                            <div className="absolute -top-4 left-0 text-[40px] font-['Dancing_Script'] text-slate-400 opacity-20 pointer-events-none italic">
                                                                Internal System Sign-off
                                                            </div>
                                                            <div className="absolute bottom-4 left-4 text-xs font-black text-gray-900 uppercase tracking-widest italic opacity-40">
                                                                Digital Signature Verified
                                                            </div>
                                                        </div>
                                                        <div className="flex justify-between items-end">
                                                            <div>
                                                                <div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">Prepared By / 编制</div>
                                                                <div className="text-sm font-black text-gray-900 uppercase">{reportPreparedBy}</div>
                                                            </div>
                                                            <div className="text-right">
                                                                <div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">Date / 日期</div>
                                                                <div className="text-sm font-bold text-gray-900 font-mono italic">{new Date().toLocaleDateString('zh-CN')}</div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-2">
                                                        <div className="border-b-2 border-orange-500 w-full h-14 flex items-center justify-center relative bg-orange-50/20 rounded-t-xl group/stamp">
                                                            <div className="w-12 h-12 border-2 border-orange-200 rounded-full flex items-center justify-center opacity-40 group-hover/stamp:opacity-100 transition-opacity transform rotate-12">
                                                                <span className="text-[8px] font-black text-orange-400 text-center leading-tight uppercase tracking-tighter">Approved<br />Quality<br />Control</span>
                                                            </div>
                                                        </div>
                                                        <div className="flex justify-between items-end">
                                                            <div>
                                                                <div className="text-[10px] font-black text-orange-500 uppercase tracking-[0.2em] mb-1">Authenticated By / 审核</div>
                                                                <div className="text-sm font-black text-orange-900 uppercase">{reportAuthenticatedBy}</div>
                                                            </div>
                                                            <div className="text-right">
                                                                <div className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] mb-1">Stamp/Seal / 印章</div>
                                                                <div className="text-sm font-medium text-gray-400 italic">Electronic Sign-off / 电子签章</div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Footer with Traceability */}
                                                <div className="pt-2 border-t-[4px] border-slate-900 flex justify-between items-center text-[10px] text-gray-400 font-black uppercase tracking-[0.3em]">
                                                    <div className="flex items-center gap-6">
                                                        <div className="px-3 py-1 bg-slate-900 text-white rounded font-black">CONFIDENTIAL / 机密</div>
                                                        <div className="flex items-center gap-2 px-3 py-1 bg-gray-50 rounded-lg border border-gray-100">
                                                            <div className="w-2 h-2 rounded-full bg-green-500"></div>
                                                            <span className="text-[9px] font-bold text-gray-500 uppercase">Status / 状态: Approved / 已审批</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-6">
                                                        <span>Date / 日期: {new Date().toLocaleDateString('zh-CN')}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-gray-400">
                        <DatabaseIcon />
                        <p className="mt-4 text-lg">请从左侧选择一个产品型号以管理数据</p>
                    </div>
                )}
            </div>

            <DeleteConfirmationModal
                isOpen={deleteModalOpen}
                onClose={() => setDeleteModalOpen(false)}
                onConfirm={confirmDeleteDataset}
                itemName={itemToDelete?.name}
                description="的所有数据吗？"
            />

            <DeleteConfirmationModal
                isOpen={!!tabToDelete}
                onClose={() => setTabToDelete(null)}
                onConfirm={confirmDeleteCustomTab}
                itemName={`标签 "${tabToDelete}"`}
                description="该操作将永久删除此标签及其下的所有文件。"
            />

            <EditCustomTabModal
                isOpen={!!tabToEdit}
                onClose={() => setTabToEdit(null)}
                onSave={handleSaveEditedTab}
                initialName={tabToEdit?.label || ''}
                initialIcon={tabToEdit?.icon || 'Folder'}
            />

            <AISettingsModal
                isOpen={showAiSettings}
                onClose={() => setShowAiSettings(false)}
            />

            {showPdfSelectModal && (
                <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-8 backdrop-blur-sm animate-in fade-in">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 border border-gray-100">
                        <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                            <h3 className="font-bold text-gray-900 flex items-center gap-2">
                                <FileText className="w-5 h-5 text-blue-600" />
                                选择产品手册
                            </h3>
                            <button onClick={() => setShowPdfSelectModal(false)} className="p-1 hover:bg-gray-200 rounded-full transition-colors text-gray-400 hover:text-gray-600">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-2 max-h-[60vh] overflow-y-auto space-y-1">
                            {manualPdfFiles.map(file => (
                                <button
                                    key={file.id}
                                    onClick={() => handleAiPdfExtract(file)}
                                    className="w-full text-left p-3 hover:bg-blue-50 hover:border-blue-100 border border-transparent rounded-xl flex items-center gap-3 transition-colors group"
                                >
                                    <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-100 flex items-center justify-center text-red-500 shrink-0 group-hover:bg-white group-hover:scale-110 transition-all">
                                        <FileText className="w-5 h-5" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="font-bold text-gray-800 truncate group-hover:text-blue-700 text-sm">{file.name}</div>
                                        <div className="text-[10px] text-gray-400 mt-0.5 font-mono">{(file.size / 1024 / 1024).toFixed(2)} MB • {new Date(file.uploadDate).toLocaleDateString()}</div>
                                    </div>
                                    <div className="opacity-0 group-hover:opacity-100 transition-opacity">
                                        <div className="p-1.5 bg-blue-600 rounded-full text-white shadow-lg shadow-blue-200">
                                            <Sparkles className="w-3 h-3" />
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                        <div className="p-3 bg-gray-50 text-[10px] text-gray-400 text-center border-t border-gray-100">
                            请选择一个 PDF 文件进行 AI 分析
                        </div>
                    </div>
                </div>
            )}
        </div >
    );
};

export default DataCenterPanel;
