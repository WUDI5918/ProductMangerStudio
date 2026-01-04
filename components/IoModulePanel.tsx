import React, { useState, useEffect, useCallback } from 'react';
import { IO_INTERFACE_OPTIONS, IO_MATERIAL_OPTIONS, IO_COUNT_OPTIONS, IO_PORT_TYPE_OPTIONS, IO_PORT_POWER_OPTIONS, EXPLANATION_DICTIONARIES, IoModuleIcon } from '../constants.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { usePermission } from '../context/PermissionContext.tsx';
import { PanelType } from '../types.ts';
import { AddToLibraryIcon } from './Icons.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { Bookmark, Cpu } from 'lucide-react';

interface SelectOption { value: string; label: string; }

const SelectInput: React.FC<{
  id: string; label: string; value: string; options: SelectOption[];
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; labelSmall?: boolean;
}> = ({ id, label, value, options, onChange, labelSmall = false }) => (
  <div>
    <label htmlFor={id} className={`block ${labelSmall ? 'text-xs' : 'text-sm'} font-medium text-gray-600 mb-1`}>{label}</label>
    <select id={id} value={value} onChange={onChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm appearance-none bg-[url('data:image/svg+xml;charset=UTF-8,%3csvg_xmlns=%27http://www.w3.org/2000/svg%27_viewBox=%270_0_24_24%27_fill=%27none%27_stroke=%27currentColor%27_stroke-width=%272%27_stroke-linecap=%27round%27_stroke-linejoin=%27round%27%3e%3cpolyline_points=%276_9_12_15_18_9%27%3e%3c/polyline%3e%3c/svg%3e')] bg-no-repeat bg-right_0.75rem_center bg-[length:1.1em]">
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

const defaultFormState = {
  commInterface: 'C', powerInterface: 'C', material: 'M',
  diCount: '0', diType: 'R', diPower: 'P',
  doCount: '0', doType: 'R', doPower: 'P',
};

const IoModulePanel: React.FC<{ initialState?: any }> = ({ initialState }) => {
  const [formState, setFormState] = useState(() => {
    if (initialState) return initialState;
    const saved = localStorage.getItem(`naming_state_${PanelType.IoModule}`);
    return saved ? JSON.parse(saved) : defaultFormState;
  });

  useEffect(() => {
    if (!initialState) {
      localStorage.setItem(`naming_state_${PanelType.IoModule}`, JSON.stringify(formState));
    }
  }, [formState, initialState]);
  const [generatedName, setGeneratedName] = useState('');
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('济南威图');
  const [explanation, setExplanation] = useState<React.ReactNode>(null);
  const { addToLibrary, templates } = useLibrary();
  const { permissionMode } = usePermission();
  const { addToast } = useToast();
  const [selectedCustomFields, setSelectedCustomFields] = useState<string[]>([]);

  useEffect(() => {
    if (initialState) {
      setFormState(initialState);
    }
  }, [initialState]);

  const handleFormChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { id, value } = e.target;
    const key = id.replace('io-', '');
    setFormState(prevState => ({ ...prevState, [key]: value }));
  };

  const generateContent = useCallback(() => {
    const { commInterface, powerInterface, material, diCount, diType, diPower, doCount, doType, doPower } = formState;
    const diConfig = diCount === '0' ? `I0NA` : `I${diCount}${diType}${diPower}`;
    const doConfig = doCount === '0' ? `O0NA` : `O${doCount}${doType}${doPower}`;
    let name = `${commInterface}${powerInterface}${material}-${diConfig}-${doConfig}`;

    // Append custom fields
    const customSuffix = selectedCustomFields.map(fieldId => {
      const [tplId, fId] = fieldId.split(':');
      const tpl = templates.find(t => t.id === tplId);
      const field = tpl?.fields.find(f => f.id === fId);
      return field ? `_${field.values[0] ?? ''}` : '';
    }).join('');

    name += customSuffix;
    setGeneratedName(name);

    let newProductName = 'IO模块';
    if (diCount !== '0' && doCount === '0') newProductName = '输入模块';
    else if (diCount === '0' && doCount !== '0') newProductName = '输出模块';
    else if (diCount !== '0' && doCount !== '0') newProductName = '输入输出模块';
    setProductName(newProductName);
    const dict = EXPLANATION_DICTIONARIES.io;
    const diExp = diCount === '0' ? `无DI (I0NA)` : `${diCount}路, ${dict.type[diType as keyof typeof dict.type]}, ${dict.power[diPower as keyof typeof dict.power]} (${diConfig})`;
    const doExp = doCount === '0' ? `无DO (O0NA)` : `${doCount}路, ${dict.type[doType as keyof typeof dict.type]}, ${dict.power[doPower as keyof typeof dict.power]} (${doConfig})`;
    setExplanation(
      <ul className="text-sm space-y-2">
        <li className="flex items-start"><strong className="w-24 shrink-0">通讯接口:</strong> <span>{dict.interface[commInterface as keyof typeof dict.interface]} ({commInterface})</span></li>
        <li className="flex items-start"><strong className="w-24 shrink-0">供电接口:</strong> <span>{dict.interface[powerInterface as keyof typeof dict.interface]} ({powerInterface})</span></li>
        <li className="flex items-start"><strong className="w-24 shrink-0">材质:</strong> <span>{dict.material[material as keyof typeof dict.material]} ({material})</span></li>
        <li className="flex items-start"><strong className="w-24 shrink-0">DI配置:</strong> <span>{diExp}</span></li>
        <li className="flex items-start"><strong className="w-24 shrink-0">DO配置:</strong> <span>{doExp}</span></li>
      </ul>
    );
  }, [formState, selectedCustomFields, templates]);

  useEffect(() => {
    generateContent();
  }, [formState, generateContent]);

  const handleAddToLibrary = () => {
    if (permissionMode === 'view') {
      addToast('请切换到编辑模式以添加型号到库。', 'info');
      return;
    }
    addToLibrary({
      panelType: PanelType.IoModule,
      formState,
      generatedName,
      productName,
      brand
    });
  };

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-800 pb-2 mb-6 border-b-2 border-orange-500 inline-block">IO模块配置</h1>
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectInput id="io-commInterface" label="通讯接口" value={formState.commInterface} options={IO_INTERFACE_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="io-powerInterface" label="供电接口" value={formState.powerInterface} options={IO_INTERFACE_OPTIONS} onChange={handleFormChange} />
          </div>
          <SelectInput id="io-material" label="材质" value={formState.material} options={IO_MATERIAL_OPTIONS} onChange={handleFormChange} />
          <div className="border-t pt-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">DI配置</label>
            <div className="grid grid-cols-2 gap-4">
              <SelectInput id="io-diCount" label="数量" value={formState.diCount} options={IO_COUNT_OPTIONS} onChange={handleFormChange} labelSmall />
              {formState.diCount !== '0' && (
                <div className="col-span-1 grid grid-cols-1 gap-4">
                  <SelectInput id="io-diType" label="类型" value={formState.diType} options={IO_PORT_TYPE_OPTIONS} onChange={handleFormChange} labelSmall />
                  <SelectInput id="io-diPower" label="电源" value={formState.diPower} options={IO_PORT_POWER_OPTIONS} onChange={handleFormChange} labelSmall />
                </div>
              )}
            </div>
          </div>
          <div className="border-t pt-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">DO配置</label>
            <div className="grid grid-cols-2 gap-4">
              <SelectInput id="io-doCount" label="数量" value={formState.doCount} options={IO_COUNT_OPTIONS} onChange={handleFormChange} labelSmall />
              {formState.doCount !== '0' && (
                <div className="col-span-1 grid grid-cols-1 gap-4">
                  <SelectInput id="io-doType" label="类型" value={formState.doType} options={IO_PORT_TYPE_OPTIONS} onChange={handleFormChange} labelSmall />
                  <SelectInput id="io-doPower" label="电源" value={formState.doPower} options={IO_PORT_POWER_OPTIONS} onChange={handleFormChange} labelSmall />
                </div>
              )}
            </div>
          </div>

          {/* Custom Rule Section */}
          {templates.filter(t => t.isGlobal).length > 0 && (
            <div className="border-t border-gray-100 pt-6 mt-2">
              <div className="flex items-center gap-2 mb-4">
                <Bookmark className="w-4 h-4 text-orange-500" />
                <label className="block text-[11px] font-black text-gray-400 uppercase tracking-[0.2em]">附加命名后缀 / Global Suffixes</label>
              </div>
              <div className="space-y-4">
                {templates.filter(t => t.isGlobal).map(tpl => (
                  <div key={tpl.id} className="bg-slate-50/50 p-3 rounded-xl border border-slate-100 group">
                    <div className="flex items-center gap-2 mb-2">
                      <Cpu className="w-3.5 h-3.5 text-gray-400 group-hover:text-orange-500 transition-colors" />
                      <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{tpl.name}</div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {tpl.fields.map(field => (
                        <label key={field.id} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all cursor-pointer select-none ${selectedCustomFields.includes(`${tpl.id}:${field.id}`)
                          ? 'bg-orange-500 border-orange-600 text-white shadow-lg shadow-orange-200 scale-[1.02]'
                          : 'bg-white border-gray-200 text-gray-600 hover:border-orange-300 hover:bg-orange-50'
                          }`}>
                          <input
                            type="checkbox"
                            className="hidden"
                            checked={selectedCustomFields.includes(`${tpl.id}:${field.id}`)}
                            onChange={(e) => {
                              const key = `${tpl.id}:${field.id}`;
                              if (e.target.checked) {
                                setSelectedCustomFields(prev => [...prev, key]);
                              } else {
                                setSelectedCustomFields(prev => prev.filter(k => k !== key));
                              }
                            }}
                          />
                          <span className="text-[10px] font-black uppercase tracking-tight">{field.key}:</span>
                          <span className={`${selectedCustomFields.includes(`${tpl.id}:${field.id}`) ? 'text-white' : 'text-gray-900'} text-xs font-bold`}>{field.values[0]}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
      <section className="bg-gray-50 p-6 rounded-lg flex flex-col border border-gray-200">
        <div className="text-center mb-6">
          <IoModuleIcon className="w-10 h-10 mx-auto text-orange-500" />
          <div className="text-base font-semibold mt-2 text-orange-600">IO模块命名系统</div>
        </div>
        <div className="flex-grow flex flex-col justify-center">
          <h2 className="text-xl font-bold text-gray-800 pb-2 mb-5 border-b-2 border-orange-500 inline-block">生成结果</h2>
          <div className="bg-orange-50 p-4 rounded-lg border border-orange-200 flex flex-col gap-3 text-orange-700">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">型号 (Model)</span>
                <p className="font-mono text-lg font-bold whitespace-nowrap overflow-x-auto pb-1">{generatedName || '...'}</p>
              </div>
              <button onClick={() => navigator.clipboard.writeText(generatedName).then(() => addToast('Copied to clipboard!', 'success'))} className="p-2 rounded-md hover:bg-orange-200/50 transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-orange-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>
              </button>
            </div>
            <div className="border-t border-orange-200 pt-3">
              <span className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品名 (Name)</span>
              <p className="font-mono text-lg font-bold">{productName || '...'}</p>
            </div>
            <div className="border-t border-orange-200 pt-3">
              <label htmlFor="io-brand-input" className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品牌 (Brand)</label>
              <input type="text" id="io-brand-input" value={brand} onChange={(e) => setBrand(e.target.value)} className="text-lg bg-transparent focus:outline-none w-full p-0 font-bold font-mono" />
            </div>
          </div>
          <button
            onClick={handleAddToLibrary}
            disabled={permissionMode === 'view'}
            title={permissionMode === 'view' ? '需要编辑权限' : '添加到产品库'}
            className="w-full bg-orange-500 text-white font-bold py-3 px-4 rounded-lg hover:bg-orange-600 transition-colors duration-200 flex items-center justify-center gap-2 mt-4 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            <AddToLibraryIcon />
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

export default IoModulePanel;
