import React, { useState, useRef, useEffect } from 'react';
import { LibraryItem } from '../types.ts';
import { useLibrary } from '../context/LibraryContext.tsx';
import { usePermission } from '../context/PermissionContext.tsx';
import { parseGeneratedName } from '../utils.ts';

import { DataManagementIcon, EmptyLibraryIcon } from './Icons.tsx';
import { useToast } from '../context/ToastContext.tsx';
import DeleteConfirmationModal from './DeleteConfirmationModal.tsx';

import { Database, Eye, Trash2 } from 'lucide-react';

interface LibraryPanelProps {
  items: LibraryItem[];
  onView: (item: LibraryItem) => void;
  setLibrary: React.Dispatch<React.SetStateAction<LibraryItem[]>>;
  onAddToDataCenter: (item: LibraryItem) => void;
}

const LibraryPanel: React.FC<LibraryPanelProps> = ({ items, onView, setLibrary, onAddToDataCenter }) => {
  const { deleteFromLibrary, addMultipleToLibrary } = useLibrary();
  const { permissionMode } = usePermission();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { addToast } = useToast();

  // Delete Modal State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ id: string; name: string } | null>(null);

  const handleDeleteClick = (item: LibraryItem) => {
    setItemToDelete({ id: item.id, name: item.generatedName });
    setDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (itemToDelete) {
      deleteFromLibrary(itemToDelete.id);
      setDeleteModalOpen(false);
      setItemToDelete(null);
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const exportToCsv = () => {
    if (items.length === 0) {
      addToast('产品型号库为空，无法导出。', 'info');
      return;
    }

    const headers = ['序号', '型号', '品名', '品牌'];
    const rows = items.map((item, index) => [
      index + 1,
      `"${item.generatedName.replace(/"/g, '""')}"`,
      `"${item.productName.replace(/"/g, '""')}"`,
      `"${item.brand.replace(/"/g, '""')}"`
    ]);

    const csvString = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    const bom = '\uFEFF';
    const csvContent = bom + csvString;

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "产品型号库.csv");
    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const rows = text.split('\n').slice(1);
      const newItems = rows.map(row => {
        const columns = row.split(',').map(col => col.trim().replace(/^"|"$/g, ''));
        if (columns.length >= 4) {
          const generatedName = columns[1];
          const parsed = parseGeneratedName(generatedName);
          return {
            generatedName: generatedName,
            productName: columns[2],
            brand: columns[3],
            panelType: parsed ? parsed.panelType : 'IoModule',
            formState: parsed ? parsed.formState : {},
          };
        }
        return null;
      }).filter(item => item !== null) as Omit<LibraryItem, 'id'>[];

      if (newItems.length > 0) {
        addMultipleToLibrary(newItems);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const exportToJson = () => {
    if (items.length === 0) {
      addToast('产品型号库为空，无法导出。', 'info');
      return;
    }

    const jsonString = JSON.stringify(items, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "library.json");
    document.body.appendChild(link);
    link.click();

    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        const importedItems = JSON.parse(text) as LibraryItem[];

        if (Array.isArray(importedItems) && importedItems.every(item => 'id' in item && 'generatedName' in item)) {
          setLibrary(importedItems);
          addToast('产品型号库已成功导入。', 'success');
        } else {
          addToast('导入的文件格式不正确。', 'error');
        }
      } catch (error) {
        console.error("Error importing JSON:", error);
        addToast('导入失败，文件内容可能不是有效的JSON格式。', 'error');
      }
    };
    reader.readAsText(file, 'utf-8');
  };



  return (
    <section>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800 pb-2 border-b-2 border-orange-500 inline-block">产品型号库</h1>
        <div className="flex gap-2">

          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="bg-blue-500 text-white font-bold py-2 px-4 rounded-lg hover:bg-blue-600 transition-colors duration-200 flex items-center gap-2"
            >
              数据管理
              <DataManagementIcon />
            </button>
            {isMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-10">
                <ul className="py-1">
                  <li>
                    <button
                      onClick={() => { document.getElementById('json-importer')?.click(); setIsMenuOpen(false); }}
                      disabled={permissionMode === 'view'}
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      导入JSON
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => { exportToJson(); setIsMenuOpen(false); }}
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                    >
                      导出为JSON
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => { document.getElementById('csv-importer')?.click(); setIsMenuOpen(false); }}
                      disabled={permissionMode === 'view'}
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      导入表格
                    </button>
                  </li>
                  <li>
                    <button
                      onClick={() => { exportToCsv(); setIsMenuOpen(false); }}
                      className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 flex items-center gap-2"
                    >
                      导出为表格
                    </button>
                  </li>
                </ul>
              </div>
            )}
          </div>
          <input type="file" id="json-importer" accept=".json" onChange={handleImportJson} style={{ display: 'none' }} />
          <input type="file" id="csv-importer" accept=".csv" onChange={handleImportCsv} style={{ display: 'none' }} />
        </div>
      </div>

      <div className="bg-white rounded-lg shadow border overflow-x-auto">
        {items.length > 0 ? (
          <table className="w-full text-sm text-left text-gray-700">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3">序号</th>
                <th scope="col" className="px-6 py-3">型号</th>
                <th scope="col" className="px-6 py-3">品名</th>
                <th scope="col" className="px-6 py-3">品牌</th>
                <th scope="col" className="px-6 py-3 text-center">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id} className="bg-white border-b hover:bg-gray-50 cursor-pointer" onClick={() => onView(item)}>
                  <td className="px-6 py-4 font-medium text-gray-900">{index + 1}</td>
                  <td className="px-6 py-4 font-mono">{item.generatedName}</td>
                  <td className="px-6 py-4">{item.productName}</td>
                  <td className="px-6 py-4">{item.brand}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-center gap-3">
                      <button
                        onClick={(e) => { e.stopPropagation(); onView(item); }}
                        className="flex items-center gap-1.5 px-2 py-1.5 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-all text-xs font-semibold group"
                        title="查看详情"
                      >
                        <Eye className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                        查看
                      </button>

                      <button
                        onClick={(e) => { e.stopPropagation(); onAddToDataCenter(item); }}
                        className="flex items-center gap-1.5 px-2 py-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all text-xs font-semibold group"
                        title="同步到数据中心"
                      >
                        <Database className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                        同步
                      </button>

                      {permissionMode === 'edit' && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteClick(item); }}
                          className="flex items-center gap-1.5 px-2 py-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all text-xs font-semibold group"
                          title="删除型号"
                        >
                          <Trash2 className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
                          删除
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="text-center p-12 text-gray-500">
            <EmptyLibraryIcon />
            <h3 className="mt-2 text-sm font-medium text-gray-900">型号库为空</h3>
            <p className="mt-1 text-sm text-gray-500">请先在其他页面生成并添加产品型号。</p>
          </div>
        )}
      </div>

      <DeleteConfirmationModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        itemName={itemToDelete?.name}
      />
    </section>
  );
};

export default LibraryPanel;
