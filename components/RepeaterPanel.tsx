import React, { useState, useEffect, useCallback } from 'react';
import {
  REPEATER_USAGE_SCENARIO_OPTIONS, REPEATER_TRANSFER_TYPE_OPTIONS,
  REPEATER_WIRING_OPTIONS_MAP, REPEATER_ALL_WIRING_OPTIONS, REPEATER_FUNCTION_OPTIONS, REPEATER_CURRENT_RATING_OPTIONS,
  RepeaterIcon
} from '../constants.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { usePermission } from '../context/PermissionContext.tsx';
import { PanelType } from '../types.ts';

interface SelectOption { value: string; label: string; }

const SelectInput: React.FC<{ id: string; label: string; value: string; options: SelectOption[]; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; }> = ({ id, label, value, options, onChange }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-600 mb-1">{label}</label>
    <select id={id} value={value} onChange={onChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm appearance-none bg-[url('data:image/svg+xml;charset=UTF-8,%3csvg_xmlns=%27http://www.w3.org/2000/svg%27_viewBox=%270_0_24_24%27_fill=%27none%27_stroke=%27currentColor%27_stroke-width=%272%27_stroke-linecap=%27round%27_stroke-linejoin=%27round%27%3e%3cpolyline_points=%276_9_12_15_18_9%27%3e%3c/polyline%3e%3c/svg%3e')] bg-no-repeat bg-right_0.75rem_center bg-[length:1.1em]">
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

const FormSection: React.FC<{ title: string; children: React.ReactNode; }> = ({ title, children }) => (
  <div>
    <h2 className="text-md font-semibold text-gray-800 border-b pb-2 mb-3">{title}</h2>
    <div className="grid grid-cols-2 gap-4">{children}</div>
  </div>
);

const defaultFormState = {
  usageScenario: 'M', transferType: '1', inletWiring: 'T', inletFunction: 'P',
  outletWiring: 'T', outletFunction: 'P', currentRating: '10A'
};

const RepeaterPanel: React.FC<{ initialState?: any }> = ({ initialState }) => {
  const [formState, setFormState] = useState(initialState || defaultFormState);
  const [generatedName, setGeneratedName] = useState('');
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('济南威图');
  const [explanation, setExplanation] = useState<React.ReactNode>(null);
  const { addToLibrary } = useLibrary();
  const { permissionMode } = usePermission();

  const [inletWiringOptions, setInletWiringOptions] = useState<SelectOption[]>([]);
  const [outletWiringOptions, setOutletWiringOptions] = useState<SelectOption[]>([]);
  
  useEffect(() => {
    if (initialState) {
      setFormState(initialState);
    }
  }, [initialState]);

  const handleFormChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { id, value } = e.target;
    const key = id.replace('repeater-', '');
    setFormState(prevState => ({ ...prevState, [key]: value }));
  };
  
  useEffect(() => {
    const { transferType } = formState;
    const config = REPEATER_WIRING_OPTIONS_MAP[transferType as keyof typeof REPEATER_WIRING_OPTIONS_MAP];
    const createOptions = (codes: string[]) => codes.map(code => ({ value: code, label: REPEATER_ALL_WIRING_OPTIONS[code as keyof typeof REPEATER_ALL_WIRING_OPTIONS] }));
    const newInletOptions = createOptions(config.inlet);
    const newOutletOptions = createOptions(config.outlet);
    setInletWiringOptions(newInletOptions);
    setOutletWiringOptions(newOutletOptions);
    setFormState(prevState => ({
      ...prevState,
      inletWiring: newInletOptions.some(o => o.value === prevState.inletWiring) ? prevState.inletWiring : newInletOptions[0].value,
      outletWiring: newOutletOptions.some(o => o.value === prevState.outletWiring) ? prevState.outletWiring : newOutletOptions[0].value,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formState.transferType]);

  const generateContent = useCallback(() => {
    const { usageScenario, transferType, inletWiring, inletFunction, outletWiring, outletFunction, currentRating } = formState;
    const generalPart = `R${usageScenario}${transferType}`;
    const inletPart = `I${inletWiring}${inletFunction}`;
    const showCurrentRating = outletFunction === 'P' || outletFunction === 'B';
    const outletPart = `O${outletWiring}${outletFunction}${showCurrentRating ? currentRating : ''}`;
    const name = `${generalPart}-${inletPart}-${outletPart}`;
    setGeneratedName(name);

    let newProductName = '中继器';
    switch (transferType) {
      case '1': newProductName = '扁圆中继模块'; break;
      case '2': newProductName = '扁圆中继模块'; break;
      case '3': newProductName = '扁平中继模块'; break;
      case '4': newProductName = '圆线中继模块'; break;
    }
    setProductName(newProductName);

    const getOptionLabel = (options: SelectOption[], value: string) => options.find(o => o.value === value)?.label.split(' (')[0] || '';
    setExplanation(
      <ul className="text-sm space-y-2">
        <li className="flex items-start"><strong>通用 ({generalPart}):</strong> <span className="ml-2">R(中继器) + {getOptionLabel(REPEATER_USAGE_SCENARIO_OPTIONS, usageScenario)} + {getOptionLabel(REPEATER_TRANSFER_TYPE_OPTIONS, transferType)}</span></li>
        <li className="flex items-start"><strong>输入 ({inletPart}):</strong> <span className="ml-2">I + {getOptionLabel(inletWiringOptions, inletWiring)} + {getOptionLabel(REPEATER_FUNCTION_OPTIONS, inletFunction)}</span></li>
        <li className="flex items-start"><strong>输出 ({outletPart}):</strong> <span className="ml-2">O + {getOptionLabel(outletWiringOptions, outletWiring)} + {getOptionLabel(REPEATER_FUNCTION_OPTIONS, outletFunction)} {showCurrentRating ? `+ ${getOptionLabel(REPEATER_CURRENT_RATING_OPTIONS, currentRating)}` : ''}</span></li>
      </ul>
    );
  }, [formState, inletWiringOptions, outletWiringOptions]);

  useEffect(() => {
    generateContent();
  }, [formState, generateContent]);
  
  const handleAddToLibrary = () => {
    if (permissionMode === 'view') {
        alert('请切换到编辑模式以添加型号到库。');
        return;
    }
    addToLibrary({
      panelType: PanelType.Repeater,
      formState,
      generatedName,
      productName,
      brand,
    });
  };

  const showCurrentRating = formState.outletFunction === 'P' || formState.outletFunction === 'B';

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-800 pb-2 mb-6 border-b-2 border-orange-500 inline-block">中继器配置</h1>
        <div className="space-y-6">
          <FormSection title="通用配置">
            <SelectInput id="repeater-usageScenario" label="使用场景" value={formState.usageScenario} options={REPEATER_USAGE_SCENARIO_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="repeater-transferType" label="转换类型" value={formState.transferType} options={REPEATER_TRANSFER_TYPE_OPTIONS} onChange={handleFormChange} />
          </FormSection>
          <FormSection title="输入配置">
            <SelectInput id="repeater-inletWiring" label="接线形式" value={formState.inletWiring} options={inletWiringOptions} onChange={handleFormChange} />
            <SelectInput id="repeater-inletFunction" label="输入功能" value={formState.inletFunction} options={REPEATER_FUNCTION_OPTIONS} onChange={handleFormChange} />
          </FormSection>
          <div>
            <h2 className="text-md font-semibold text-gray-800 border-b pb-2 mb-3">输出配置</h2>
            <div className="grid grid-cols-2 gap-4">
              <SelectInput id="repeater-outletWiring" label="接线形式" value={formState.outletWiring} options={outletWiringOptions} onChange={handleFormChange} />
              <SelectInput id="repeater-outletFunction" label="输出功能" value={formState.outletFunction} options={REPEATER_FUNCTION_OPTIONS} onChange={handleFormChange} />
            </div>
            {showCurrentRating && (
              <div className="mt-4">
                <SelectInput id="repeater-currentRating" label="电流规格" value={formState.currentRating} options={REPEATER_CURRENT_RATING_OPTIONS} onChange={handleFormChange} />
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="bg-gray-50 p-6 rounded-lg flex flex-col border border-gray-200">
        <div className="text-center mb-6">
          <RepeaterIcon className="w-10 h-10 mx-auto text-orange-500" />
          <div className="text-base font-semibold mt-2 text-orange-600">中继器命名系统</div>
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
              <label htmlFor="repeater-brand-input" className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品牌 (Brand)</label>
              <input type="text" id="repeater-brand-input" value={brand} onChange={(e) => setBrand(e.target.value)} className="text-lg bg-transparent focus:outline-none w-full p-0 font-bold font-mono"/>
            </div>
          </div>
          <button
            onClick={handleAddToLibrary}
            disabled={permissionMode === 'view'}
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

export default RepeaterPanel;
