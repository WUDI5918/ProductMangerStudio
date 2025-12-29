import React, { useState, useEffect, useCallback } from 'react';
import {
  POWER_BOX_INPUT_VOLTAGE_OPTIONS, POWER_BOX_LOGIC_POWER_OPTIONS, POWER_BOX_CONNECTOR_TYPE_OPTIONS,
  POWER_BOX_OUTPUT_VOLTAGE_OPTIONS, POWER_BOX_OUTPUT_CURRENT_OPTIONS, POWER_BOX_OUTPUT_CHANNEL_OPTIONS,
  POWER_BOX_CELL_ENABLED_OPTIONS, POWER_BOX_CELL_BRAND_OPTIONS,
  EXPLANATION_DICTIONARIES,
  PowerBoxIcon
} from '../constants.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { usePermission } from '../context/PermissionContext.tsx';
import { PanelType } from '../types.ts';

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
  placeholder?: string;
}> = ({ id, label, value, onChange, placeholder }) => (
  <div>
    <label htmlFor={id} className={`block text-sm font-medium text-gray-600 mb-1`}>{label}</label>
    <input
      id={id}
      type="text"
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm"
      maxLength={2}
    />
  </div>
);

const FormSection: React.FC<{ title: string; children: React.ReactNode; }> = ({ title, children }) => (
  <div>
    <h2 className="text-md font-semibold text-gray-800 border-b pb-2 mb-3">{title}</h2>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
  </div>
);

const defaultFormState = {
  inputVoltage: '2',
  logicPower: '1',
  inputConnector: 'F',
  outputVoltage: '24',
  outputCurrent: '20',
  outputChannel: 'S',
  outputConnector: 'F',
  cellEnabled: '0',
  cellBrand: 'HW',
  customCellBrandCode: '',
};

const PowerBoxPanel: React.FC<{ initialState?: any }> = ({ initialState }) => {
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
    const key = id.replace('powerbox-', '');
    setFormState(prevState => ({ ...prevState, [key]: value }));
  };

  const generateContent = useCallback(() => {
    const {
        inputVoltage, logicPower, inputConnector,
        outputVoltage, outputCurrent, outputChannel, outputConnector,
        cellEnabled, cellBrand, customCellBrandCode
    } = formState;

    const inputPart = `${inputVoltage}${logicPower}${inputConnector}`;
    const outputPart = `${outputVoltage}${outputCurrent}${outputChannel}${outputConnector}`;

    let cellPart = '';
    if (cellEnabled === '1') {
      cellPart = cellBrand === 'C' ? customCellBrandCode.toUpperCase() : cellBrand;
    }

    const name = `P${cellPart}-${inputPart}-${outputPart}`;

    setGeneratedName(name);
    setProductName('电源箱');

    const dict = EXPLANATION_DICTIONARIES.powerbox;
    const combinedPrefix = `P${cellPart}`;

    setExplanation(
      <ul className="text-sm space-y-2">
        <li className="flex flex-col">
          <strong>前缀与电芯 ({combinedPrefix}):</strong>
          <ul className="pl-4 list-disc list-inside">
            <li>P: 电源箱</li>
            {cellEnabled === '1' && cellPart ? (
                <li>
                    {cellPart}: 电芯品牌 - {cellBrand === 'C'
                        ? `自定义`
                        : dict.cellBrand[cellBrand as keyof typeof dict.cellBrand]}
                </li>
            ) : (
                 <li>无电芯配置</li>
            )}
          </ul>
        </li>
        <li className="flex flex-col">
            <strong>输入 ({inputPart}):</strong>
            <ul className="pl-4 list-disc list-inside">
                <li>{dict.inputVoltage[inputVoltage as keyof typeof dict.inputVoltage]} ({inputVoltage})</li>
                <li>{dict.logicPower[logicPower as keyof typeof dict.logicPower]} ({logicPower})</li>
                <li>{dict.connector[inputConnector as keyof typeof dict.connector]} ({inputConnector})</li>
            </ul>
        </li>
        <li className="flex flex-col">
            <strong>输出 ({outputPart}):</strong>
            <ul className="pl-4 list-disc list-inside">
                <li>{outputVoltage}V / {outputCurrent}A</li>
                <li>{dict.channel[outputChannel as keyof typeof dict.channel]} ({outputChannel})</li>
                <li>{dict.connector[outputConnector as keyof typeof dict.connector]} ({outputConnector})</li>
            </ul>
        </li>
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
    addToLibrary({
      panelType: PanelType.PowerBox,
      formState,
      generatedName,
      productName,
      brand
    });
  };

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-800 pb-2 mb-6 border-b-2 border-orange-500 inline-block">电源箱配置</h1>
        <div className="space-y-6">
          <FormSection title="电芯配置">
            <div className="col-span-1 sm:col-span-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <SelectInput id="powerbox-cellEnabled" label="是否启用" value={formState.cellEnabled} options={POWER_BOX_CELL_ENABLED_OPTIONS} onChange={handleFormChange} />
                    {formState.cellEnabled === '1' && (
                        <SelectInput id="powerbox-cellBrand" label="电芯品牌" value={formState.cellBrand} options={POWER_BOX_CELL_BRAND_OPTIONS} onChange={handleFormChange} />
                    )}
                </div>
                {formState.cellEnabled === '1' && formState.cellBrand === 'C' && (
                    <div className="mt-4">
                        <TextInput
                          id="powerbox-customCellBrandCode"
                          label="自定义品牌代码 (2个字母)"
                          value={formState.customCellBrandCode}
                          onChange={handleFormChange}
                          placeholder="例如: AB"
                        />
                    </div>
                )}
            </div>
          </FormSection>
          <FormSection title="输入配置">
            <SelectInput id="powerbox-inputVoltage" label="输入电压" value={formState.inputVoltage} options={POWER_BOX_INPUT_VOLTAGE_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="powerbox-logicPower" label="是否支持逻辑电" value={formState.logicPower} options={POWER_BOX_LOGIC_POWER_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="powerbox-inputConnector" label="输入接口形式" value={formState.inputConnector} options={POWER_BOX_CONNECTOR_TYPE_OPTIONS} onChange={handleFormChange} />
          </FormSection>
          <FormSection title="输出配置">
            <SelectInput id="powerbox-outputVoltage" label="输出电压" value={formState.outputVoltage} options={POWER_BOX_OUTPUT_VOLTAGE_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="powerbox-outputCurrent" label="输出电流" value={formState.outputCurrent} options={POWER_BOX_OUTPUT_CURRENT_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="powerbox-outputChannel" label="输出路数" value={formState.outputChannel} options={POWER_BOX_OUTPUT_CHANNEL_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="powerbox-outputConnector" label="输出接口形式" value={formState.outputConnector} options={POWER_BOX_CONNECTOR_TYPE_OPTIONS} onChange={handleFormChange} />
          </FormSection>
        </div>
      </section>
      <section className="bg-gray-50 p-6 rounded-lg flex flex-col border border-gray-200">
        <div className="text-center mb-6">
          <PowerBoxIcon className="w-10 h-10 mx-auto text-orange-500" />
          <div className="text-base font-semibold mt-2 text-orange-600">电源箱命名系统</div>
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
              <label htmlFor="powerbox-brand-input" className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品牌 (Brand)</label>
              <input type="text" id="powerbox-brand-input" value={brand} onChange={(e) => setBrand(e.target.value)} className="text-lg bg-transparent focus:outline-none w-full p-0 font-bold font-mono"/>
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

export default PowerBoxPanel;
