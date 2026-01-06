import React, { useState, useEffect, useCallback, useMemo, useContext } from 'react';
import { PanelType, LibraryItem, CustomComponentTemplate } from './types.ts';
import { IoModuleIcon, DriverCardIcon, GatewayIcon, RepeaterIcon, PowerBoxIcon, TerminalResistorIcon, WireHarnessClipIcon, CableEndCoverIcon, PushInRivetIcon, SystemAccessoryIcon, ElectricRollerIcon } from './constants.tsx';
import { v4 as uuidv4 } from 'uuid';
import IoModulePanel from './components/IoModulePanel.tsx';
import DriverCardPanel from './components/DriverCardPanel.tsx';
import GatewayPanel from './components/GatewayPanel.tsx';
import RepeaterPanel from './components/RepeaterPanel.tsx';
import PowerBoxPanel from './components/PowerBoxPanel.tsx';
import TerminalResistorPanel from './components/TerminalResistorPanel.tsx';
import WireHarnessClipPanel from './components/WireHarnessClipPanel.tsx';
import CableEndCoverPanel from './components/CableEndCoverPanel.tsx';
import PushInRivetPanel from './components/PushInRivetPanel.tsx';
import SystemAccessoryPanel from './components/SystemAccessoryPanel.tsx';
import ElectricRollerPanel from './components/ElectricRollerPanel.tsx';
import LibraryPanel from './components/LibraryPanel.tsx';
import { LibraryContext } from './context/LibraryContext.tsx';
import { PermissionProvider, usePermission } from './context/PermissionContext.tsx';
import PermissionModal from './components/PermissionModal.tsx';
import { NamingIcon, LibraryIcon, LogoIcon, LockClosedIcon, LockOpenIcon, ChevronDownIcon, DatabaseIcon, FolderIcon } from './components/Icons.tsx';
import { ToastProvider, useToast } from './context/ToastContext.tsx';
import DataCenterPanel from './components/DataCenterPanel.tsx';
import AssetLibraryPanel from './components/AssetLibraryPanel.tsx';
import { DataProvider } from './context/DataContext.tsx';
import { dbService } from './services/db.ts';
import { NavigationProvider, useNavigation } from './context/NavigationContext.tsx';




const panelOrder = [
  PanelType.IoModule,
  PanelType.DriverCard,
  PanelType.Gateway,
  PanelType.Repeater,
  PanelType.PowerBox,
  PanelType.TerminalResistor,
  PanelType.WireHarnessClip,
  PanelType.CableEndCover,
  PanelType.PushInRivet,
  PanelType.SystemAccessory,
];

const AppContent: React.FC = () => {
  const [activeView, setActiveView] = useState<'naming' | 'library' | 'datacenter' | 'asset-library'>(() => {
    return (localStorage.getItem('app_activeView') as any) || 'naming';
  });
  const [activePanel, setActivePanel] = useState<PanelType>(() => {
    return (localStorage.getItem('app_activePanel') as PanelType) || PanelType.IoModule;
  });
  const [library, setLibrary] = useState<LibraryItem[]>(() => {
    const saved = localStorage.getItem('app_library');
    return saved ? JSON.parse(saved) : [];
  });
  const [initialState, setInitialState] = useState<any>(null);
  const [openCategories, setOpenCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem('app_openCategories');
    return saved ? JSON.parse(saved) : ['系统附件'];
  });
  const { addToast } = useToast();
  const { registerSetActiveView } = useNavigation();

  // Register setActiveView with NavigationContext
  useEffect(() => {
    registerSetActiveView(setActiveView);
  }, [registerSetActiveView]);

  useEffect(() => {
    localStorage.setItem('app_activeView', activeView);
  }, [activeView]);

  useEffect(() => {
    localStorage.setItem('app_activePanel', activePanel);
  }, [activePanel]);

  useEffect(() => {
    localStorage.setItem('app_openCategories', JSON.stringify(openCategories));
  }, [openCategories]);

  useEffect(() => {
    // Save lightweight version to localStorage for fast initial render
    // Stripping out heavy base64 image data to avoid quota limits
    const lightLibrary = library.map((item) => ({
      ...item,
      coverImageData: undefined,
      customComponents: item.customComponents?.map(c => ({ ...c, imageUrl: undefined }))
    }));
    try {
      localStorage.setItem('app_library', JSON.stringify(lightLibrary));
    } catch (e) {
      console.warn('Failed to save library to localStorage:', e);
    }
  }, [library]);

  const [templates, setTemplates] = useState<CustomComponentTemplate[]>(() => {
    const saved = localStorage.getItem('app_component_templates');
    return saved ? JSON.parse(saved) : [];
  });

  // Background sync with IndexedDB
  useEffect(() => {
    const syncData = async () => {
      try {
        let dbLib = await dbService.getLibraryItems();
        let dbTemps = await dbService.getTemplates();

        if (dbLib.length > 0) {
          setLibrary(dbLib.sort((a, b) => panelOrder.indexOf(a.panelType) - panelOrder.indexOf(b.panelType)));
        } else {
          // One-time migration to DB
          const savedLib = localStorage.getItem('app_library');
          if (savedLib) {
            const parsed = JSON.parse(savedLib);
            if (Array.isArray(parsed) && parsed.length > 0) {
              await dbService.addMultipleLibraryItems(parsed);
            }
          }
        }

        // --- Dataset Migration / Initialization ---
        const isMigrationDone = await dbService.getPref('migration_datasets_done', false);
        let dbDatasets = await dbService.getDatasets();
        if (!isMigrationDone && dbDatasets.length === 0 && dbLib.length > 0) {
          // Initialize datasets from existing library
          for (const item of dbLib) {
            await dbService.addDataset({
              ...item,
              createdAt: new Date().toISOString()
            });
          }
          await dbService.setPref('migration_datasets_done', true);
        }

        if (dbTemps.length > 0) {
          setTemplates(dbTemps);
        } else {
          // One-time migration to DB
          const savedTemps = localStorage.getItem('app_component_templates');
          if (savedTemps) {
            const parsed = JSON.parse(savedTemps);
            if (Array.isArray(parsed) && parsed.length > 0) {
              for (const t of parsed) {
                await dbService.addTemplate(t);
              }
            }
          }
        }
      } catch (error) {
        console.error('Background sync failed:', error);
      }
    };
    syncData();
  }, []);

  const addTemplate = useCallback(async (template: CustomComponentTemplate) => {
    await dbService.addTemplate(template);
    setTemplates(prev => [...prev, template]);
    addToast('组件模板已保存', 'success');
  }, [addToast]);

  const deleteTemplate = useCallback(async (id: string) => {
    await dbService.deleteTemplate(id);
    setTemplates(prev => prev.filter(t => t.id !== id));
    addToast('模板已删除', 'success');
  }, [addToast]);

  const updateTemplate = useCallback(async (template: CustomComponentTemplate) => {
    await dbService.updateTemplate(template);
    setTemplates(prev => prev.map(t => t.id === template.id ? template : t));
  }, []);

  const addToLibrary = useCallback(async (item: Omit<LibraryItem, 'id'>) => {
    if (library.some(existingItem => existingItem.generatedName === item.generatedName)) {
      addToast('型号已存在，无需添加。', 'info');
      return;
    }

    // Include global components
    const globalComponents = templates
      .filter(t => t.isGlobal)
      .map(t => ({
        id: uuidv4(),
        name: t.name,
        fields: t.fields.map(f => ({ ...f, id: uuidv4() })),
        tabName: t.tabName,
        layout: t.layout,
        imageUrl: t.imageUrl
      }));

    const newItem = {
      ...item,
      id: new Date().toISOString(),
      customComponents: [...(item.customComponents || []), ...globalComponents]
    };

    try {
      await dbService.addLibraryItem(newItem);
      setLibrary(prev => [...prev, newItem].sort((a, b) => panelOrder.indexOf(a.panelType) - panelOrder.indexOf(b.panelType)));
      addToast(`${newItem.generatedName} 已成功添加到库中!`, 'success');
    } catch (error) {
      console.error('Failed to add to library:', error);
      addToast('添加失败，请检查数据库连接。', 'error');
    }
  }, [library, templates, addToast]);

  const addMultipleToLibrary = useCallback(async (items: Omit<LibraryItem, 'id'>[]) => {
    const newItems = items.filter(item => !library.some(existingItem => existingItem.generatedName === item.generatedName));
    if (newItems.length === 0) {
      addToast('所有导入的型号都已存在，无需添加。', 'info');
      return;
    }

    // Include global components for each new item
    const globalComponents = templates
      .filter(t => t.isGlobal)
      .map(t => ({
        id: uuidv4(),
        name: t.name,
        fields: t.fields.map(f => ({ ...f, id: uuidv4() })),
        tabName: t.tabName,
        layout: t.layout,
        imageUrl: t.imageUrl
      }));

    const itemsWithIds = newItems.map((item, idx) => ({
      ...item,
      id: new Date().toISOString() + Math.random() + idx,
      customComponents: [...(item.customComponents || []), ...globalComponents.map(gc => ({ ...gc, id: uuidv4() }))]
    }));

    await dbService.addMultipleLibraryItems(itemsWithIds);
    setLibrary(prev => [...prev, ...itemsWithIds].sort((a, b) => panelOrder.indexOf(a.panelType) - panelOrder.indexOf(b.panelType)));
    addToast(`${itemsWithIds.length} 个新型号已成功添加到库中!`, 'success');
  }, [library, templates, addToast]);

  const deleteFromLibrary = useCallback(async (id: string) => {
    try {
      await dbService.deleteLibraryItem(id);
      setLibrary(library => library.filter(item => item.id !== id));
      addToast('型号已从库中删除。', 'success');
    } catch (error) {
      console.error('Failed to delete from library:', error);
      addToast('删除失败，请重试。', 'error');
    }
  }, [addToast]);

  const updateLibraryItem = useCallback(async (updatedItem: LibraryItem, silent: boolean = false) => {
    await dbService.updateLibraryItem(updatedItem);

    // Also sync with Data Center datasets if present
    const datasets = await dbService.getDatasets();
    const existingDs = datasets.find(d => d.id === updatedItem.id);
    if (existingDs) {
      await dbService.addDataset({
        ...updatedItem,
        createdAt: existingDs.createdAt
      });
    }

    setLibrary(prev => prev.map(item => item.id === updatedItem.id ? updatedItem : item));
    if (!silent) {
      addToast('产品信息已更新!', 'success');
    }
  }, [addToast]);

  const handleViewItem = (item: LibraryItem) => {
    setActiveView('naming');
    setActivePanel(item.panelType);
    setInitialState(item.formState);
  };

  const handleAddToDataCenter = useCallback(async (item: LibraryItem) => {
    // Check if already in Data Center
    const datasets = await dbService.getDatasets();
    const existing = datasets.find(d => d.id === item.id);

    if (existing) {
      addToast(`${item.generatedName} 已在数据中心中`, 'info');
      return;
    }

    try {
      await dbService.addDataset({
        ...item,
        createdAt: new Date().toISOString()
      });
      addToast(`${item.generatedName} 已添加到数据中心!`, 'success');
    } catch (error) {
      console.error('Failed to add to data center:', error);
      addToast('同步失败，请检查数据库。', 'error');
    }
  }, [addToast]);

  const handleNavClick = (view: 'naming' | 'library' | 'datacenter' | 'asset-library') => {
    setActiveView(view);
    if (view === 'naming') {
      setInitialState(null); // Reset initial state when switching to naming view
    }
  };

  const handlePanelSwitch = (panel: PanelType) => {
    setActivePanel(panel);
    setInitialState(null); // Reset initial state when switching panels
  };

  const toggleCategory = (label: string) => {
    setOpenCategories(prev =>
      prev.includes(label) ? prev.filter(cat => cat !== label) : [...prev, label]
    );
  };

  const renderPanel = () => {
    const props = { initialState };
    switch (activePanel) {
      case PanelType.IoModule:
        return <IoModulePanel {...props} />;
      case PanelType.DriverCard:
        return <DriverCardPanel {...props} />;
      case PanelType.Gateway:
        return <GatewayPanel {...props} />;
      case PanelType.Repeater:
        return <RepeaterPanel {...props} />;
      case PanelType.PowerBox:
        return <PowerBoxPanel {...props} />;
      case PanelType.ElectricRoller:
        return <ElectricRollerPanel {...props} />;
      case PanelType.TerminalResistor:
        return <TerminalResistorPanel {...props} />;
      case PanelType.WireHarnessClip:
        return <WireHarnessClipPanel {...props} />;
      case PanelType.CableEndCover:
        return <CableEndCoverPanel {...props} />;
      case PanelType.PushInRivet:
        return <PushInRivetPanel {...props} />;
      case PanelType.SystemAccessory:
        return <SystemAccessoryPanel {...props} />;
      default:
        return <IoModulePanel {...props} />;
    }
  };

  const contextValue = useMemo(() => ({
    addToLibrary,
    addMultipleToLibrary,
    deleteFromLibrary,
    updateLibraryItem,
    templates,
    addTemplate,
    deleteTemplate,
    updateTemplate
  }), [addToLibrary, addMultipleToLibrary, deleteFromLibrary, updateLibraryItem, templates, addTemplate, deleteTemplate, updateTemplate]);

  const panelConfig = [
    { type: 'panel', data: { type: PanelType.IoModule, label: 'IO模块', icon: <IoModuleIcon className="h-5 w-5" /> } },
    { type: 'panel', data: { type: PanelType.DriverCard, label: '驱动卡', icon: <DriverCardIcon className="h-5 w-5" /> } },
    { type: 'panel', data: { type: PanelType.Gateway, label: '网关', icon: <GatewayIcon className="h-5 w-5" /> } },
    { type: 'panel', data: { type: PanelType.Repeater, label: '中继器', icon: <RepeaterIcon className="h-5 w-5" /> } },
    { type: 'panel', data: { type: PanelType.PowerBox, label: '电源箱', icon: <PowerBoxIcon className="h-5 w-5" /> } },
    { type: 'panel', data: { type: PanelType.ElectricRoller, label: '电动辊筒', icon: <ElectricRollerIcon className="h-5 w-5" /> } },
    {
      type: 'category',
      label: '系统附件',
      icon: <SystemAccessoryIcon className="h-5 w-5" />,
      panels: [
        { type: PanelType.TerminalResistor, label: '末端电阻模块', icon: <TerminalResistorIcon className="h-5 w-5" /> },
        { type: PanelType.WireHarnessClip, label: '梳线夹', icon: <WireHarnessClipIcon className="h-5 w-5" /> },
        { type: PanelType.CableEndCover, label: '线缆终端护套', icon: <CableEndCoverIcon className="h-5 w-5" /> },
        { type: PanelType.PushInRivet, label: '穿心膨胀铆钉', icon: <PushInRivetIcon className="h-5 w-5" /> },
        { type: PanelType.SystemAccessory, label: '电缆', icon: <SystemAccessoryIcon className="h-5 w-5" /> },
      ]
    }
  ];



  return (
    <LibraryContext.Provider value={contextValue}>
      <PermissionProvider>
        <div className="flex h-screen bg-gray-100 font-sans">
          {/* Header */}
          <header className="absolute top-0 left-0 right-0 bg-white shadow-md z-20 flex items-center justify-between px-6 py-2 h-16">
            <div className="flex items-center gap-4">
              <LogoIcon />
              <h1 className="text-xl font-bold text-gray-800">产品管理中心</h1>
            </div>
            <nav className="flex items-center gap-2">
              {(['naming', 'library', 'datacenter', 'asset-library'] as const).map(view => (
                <button
                  key={view}
                  onClick={() => handleNavClick(view)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md font-semibold transition-colors duration-200 ${activeView === view
                    ? 'bg-orange-500 text-white shadow'
                    : 'text-gray-600 hover:bg-gray-200'
                    }`}
                >
                  {view === 'naming' ? <NamingIcon /> : view === 'library' ? <LibraryIcon /> : view === 'asset-library' ? <FolderIcon /> : <DatabaseIcon />}
                  {view === 'naming' ? '产品命名' : view === 'library' ? '产品型号库' : view === 'asset-library' ? '资产库' : '数据中心'}
                </button>
              ))}

            </nav>
          </header>

          <div className="flex w-full pt-16">
            {/* Sidebar */}
            {activeView === 'naming' && (
              <aside className="w-64 bg-white shadow-lg flex-shrink-0">
                <nav className="p-4">
                  <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3 px-2">产品类型</h2>
                  <ul className="space-y-1">
                    {panelConfig.map((item) => {
                      if (item.type === 'panel') {
                        const { type, label, icon } = item.data;
                        return (
                          <li key={type}>
                            <button
                              onClick={() => handlePanelSwitch(type)}
                              className={`w-full text-left flex items-center gap-3 px-3 py-3 rounded-lg font-medium transition-all duration-200 ${activePanel === type
                                ? 'bg-orange-100 text-orange-600'
                                : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                                }`}
                            >
                              {icon}
                              <span>{label}</span>
                            </button>
                          </li>
                        );
                      }

                      if (item.type === 'category') {
                        const { label, icon, panels } = item;
                        const isOpen = openCategories.includes(label);
                        const isCategoryActive = panels.some(p => p.type === activePanel);

                        return (
                          <li key={label}>
                            <button
                              onClick={() => toggleCategory(label)}
                              className={`w-full text-left flex items-center justify-between gap-3 px-3 py-3 rounded-lg font-medium transition-all duration-200 ${isCategoryActive ? 'bg-orange-100 text-orange-600' : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                                }`}
                            >
                              <div className="flex items-center gap-3">
                                {icon}
                                <span>{label}</span>
                              </div>
                              <ChevronDownIcon />
                            </button>
                            {isOpen && (
                              <ul className="pl-4 pt-2 space-y-1">
                                {panels.map(({ type, label, icon }) => (
                                  <li key={type}>
                                    <button
                                      onClick={() => handlePanelSwitch(type)}
                                      className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg font-medium transition-all duration-200 text-sm ${activePanel === type
                                        ? 'bg-orange-100 text-orange-600'
                                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-800'
                                        }`}
                                    >
                                      {icon}
                                      <span>{label}</span>
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </li>
                        );
                      }
                      return null;
                    })}
                  </ul>
                </nav>
              </aside>
            )}

            {/* Main Content */}
            <main className={`flex-grow ${activeView === 'datacenter' || activeView === 'asset-library' ? 'w-full overflow-hidden' : `overflow-y-auto ${activeView === 'library' ? 'w-full p-8' : 'p-8'}`}`}>
              {activeView === 'naming' ? (
                renderPanel()
              ) : activeView === 'library' ? (
                <LibraryPanel items={library} onView={handleViewItem} setLibrary={setLibrary} onAddToDataCenter={handleAddToDataCenter} />
              ) : activeView === 'asset-library' ? (
                <AssetLibraryPanel />
              ) : (
                <DataCenterPanel items={library} />
              )}
            </main>
          </div>
        </div>
      </PermissionProvider>
    </LibraryContext.Provider>
  );
};

const App: React.FC = () => (
  <ToastProvider>
    <NavigationProvider>
      <DataProvider>
        <AppContent />
      </DataProvider>
    </NavigationProvider>
  </ToastProvider>
);

export default App;
