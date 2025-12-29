import React, { useState, useEffect, useCallback } from 'react';
import { WHC_COLOR_OPTIONS, EXPLANATION_DICTIONARIES, WireHarnessClipIcon } from '../constants.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { usePermission } from '../context/PermissionContext.tsx';
import { PanelType } from '../types.ts';

// Helper Components
interface SelectOption { value: string; label: string; }
const SelectInput: React.FC<{
  id: string; label: string; value: string; options: SelectOption[];
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}> = ({ id, label, value, options, onChange }) => (
  <div>
    <label htmlFor={id} className={`block text-sm font-medium text-gray-600 mb-1`}>{label}</label>
    <select id={id} value={value} onChange={onChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm appearance-none bg-[url('data:image/svg+xml;charset=UTF-8,%3csvg_xmlns=%27http://www.w3.org/2000/svg%27_viewBox=%270_0_24_24%27_fill=%27none%27_stroke=%27currentColor%27_stroke-width=%272%27_stroke-linecap=%27round%27_stroke-linejoin=%27round%27%3e%3cpolyline_points=%276_9_12_15_18_9%27%3e%3c/polyline%3e%3c/svg%3e')] bg-no-repeat bg-right_0.75rem_center bg-[length:1.1em]">
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

const TextInput: React.FC<{
  id: string; label: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string; type?: string; addon?: string; maxLength?: number;
}> = ({ id, label, value, onChange, placeholder, type = 'text', addon, maxLength }) => (
  <div>
    <label htmlFor={id} className={`block text-sm font-medium text-gray-600 mb-1`}>{label}</label>
    <div className="relative">
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        maxLength={maxLength}
        className={`w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm ${addon ? 'pr-12' : ''}`}
        min="0"
      />
      {addon && <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 pointer-events-none">{addon}</span>}
    </div>
  </div>
);

// Default State
const defaultFormState = {
  cableCount: '2',
  wireCount: '2',
  wireArea: '4',
  color: 'B',
  customColor: '',
  version: '1',
};

// Panel Component
const WireHarnessClipPanel: React.FC<{ initialState?: any }> = ({ initialState }) => {
  const [formState, setFormState] = useState(initialState || defaultFormState);
  const [generatedName, setGeneratedName] = useState('');
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('济南威图');
  const [explanation, setExplanation] = useState<React.ReactNode>(null);
  const { addToLibrary } = useLibrary();
  const { permissionMode } = usePermission();

  useEffect(() => {
    if (initialState) {
      setFormState(initialState);
    }
  }, [initialState]);

  const handleFormChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
    const { id, value } = e.target;
    const key = id.replace('whc-', '');
    setFormState(prevState => ({ ...prevState, [key]: value }));
  };

  const generateContent = useCallback(() => {
    const { cableCount, wireCount, wireArea, color, customColor, version } = formState;

    const colorCode = color === 'C' ? customColor.toUpperCase() : color;

    const isInvalid = !cableCount || !wireCount || !wireArea || !color || !version ||
                      !colorCode || Number(cableCount) <= 0 || Number(wireCount) <= 0 ||
                      Number(wireArea) <= 0 || Number(version) <= 0;

    if (isInvalid) {
      setGeneratedName('请输入所有有效的配置参数');
      setProductName('');
      setExplanation(null);
      return;
    }

    const name = `WHC-${cableCount}*(${wireCount}*${wireArea}mm²)-${colorCode}${version}`;
    setGeneratedName(name);
    setProductName('梳线夹');

    const dict = EXPLANATION_DICTIONARIES.wireHarnessClip;
    const colorExplanation = color === 'C' 
      ? `自定义 (${colorCode})` 
      : `${dict.color[color as keyof typeof dict.color]} (${colorCode})`;

    setExplanation(
      <ul className="text-sm space-y-2">
        <li><code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded">WHC</code> → 产品类型 (线束夹)</li>
        <li><code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded">{cableCount}</code> → 电缆数量</li>
        <li><code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded">{wireCount}*{wireArea}mm²</code> → 导线规格 ({wireCount}根 {wireArea}mm² 导线)</li>
        <li><code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded">{colorCode}</code> → 颜色 ({colorExplanation})</li>
        <li><code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded">{version}</code> → 版本号</li>
      </ul>
    );
  }, [formState]);

  useEffect(() => {
    generateContent();
  }, [formState, generateContent]);

  const handleAddToLibrary = () => {
    if (permissionMode === 'view') {
        alert('请切换到编辑模式以添加型号到库。');
        return;
    }
    if (generatedName.includes('请输入')) {
      alert('无法添加，请输入所有有效的配置参数。');
      return;
    }
    addToLibrary({
      panelType: PanelType.WireHarnessClip,
      formState,
      generatedName,
      productName,
      brand
    });
  };

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-800 pb-2 mb-6 border-b-2 border-orange-500 inline-block">梳线夹配置</h1>
        <div className="space-y-4">
            <TextInput
                id="whc-cableCount"
                label="电缆数量 (N)"
                type="number"
                value={formState.cableCount}
                onChange={handleFormChange}
                placeholder="例如: 2"
            />
            <TextInput
                id="whc-wireCount"
                label="单根电缆内导线数量 (M)"
                type="number"
                value={formState.wireCount}
                onChange={handleFormChange}
                placeholder="例如: 2"
            />
            <TextInput
                id="whc-wireArea"
                label="导线截面积 (Y)"
                type="number"
                value={formState.wireArea}
                onChange={handleFormChange}
                placeholder="例如: 4"
                addon="mm²"
            />
            <SelectInput id="whc-color" label="颜色 (C)" value={formState.color} options={WHC_COLOR_OPTIONS} onChange={handleFormChange} />
            {formState.color === 'C' && (
              <TextInput
                id="whc-customColor"
                label="自定义颜色代码 (1-2个字母)"
                value={formState.customColor}
                onChange={handleFormChange}
                placeholder="例如: P"
                maxLength={2}
              />
            )}
            <TextInput
                id="whc-version"
                label="版本号 (V)"
                type="number"
                value={formState.version}
                onChange={handleFormChange}
                placeholder="例如: 1"
            />
        </div>
      </section>
      <section className="bg-gray-50 p-6 rounded-lg flex flex-col border border-gray-200">
        <div className="text-center mb-6">
            <WireHarnessClipIcon className="w-10 h-10 mx-auto text-orange-500" />
          <div className="text-base font-semibold mt-2 text-orange-600">梳线夹命名系统</div>
        </div>
        <div className="flex-grow flex flex-col justify-center">
          <h2 className="text-xl font-bold text-gray-800 pb-2 mb-5 border-b-2 border-orange-500 inline-block">生成结果</h2>
          <div className="bg-orange-50 p-4 rounded-lg border border-orange-200 flex flex-col gap-3 text-orange-700">
            <div>
              <span className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">型号 (Model)</span>
              <p className="font-mono text-lg font-bold whitespace-nowrap overflow-x-auto pb-1">{generatedName || '...'}</p>
            </div>
            <div className="border-t border-orange-200 pt-3">
              <span className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品名 (Name)</span>
              <p className="font-mono text-lg font-bold">{productName || '...'}</p>
            </div>
            <div className="border-t border-orange-200 pt-3">
              <label htmlFor="whc-brand-input" className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品牌 (Brand)</label>
              <input type="text" id="whc-brand-input" value={brand} onChange={(e) => setBrand(e.target.value)} className="text-lg bg-transparent focus:outline-none w-full p-0 font-bold font-mono"/>
            </div>
          </div>
          <button
            onClick={handleAddToLibrary}
            disabled={generatedName.includes('请输入') || permissionMode === 'view'}
            title={permissionMode === 'view' ? '需要编辑权限' : '添加到产品库'}
            className="w-full bg-orange-500 text-white font-bold py-3 px-4 rounded-lg hover:bg-orange-600 transition-colors duration-200 flex items-center justify-center gap-2 mt-4 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
            添加到库
          </button>
          <div className="bg-white p-4 rounded-lg border border-gray-200 mt-6">
            <h4 className="text-base font-semibold mb-3 text-orange-600">命名规则说明</h4>
            {explanation}
          </div>
        </div>
      </section>
    </div>
  );
};

export default WireHarnessClipPanel;
