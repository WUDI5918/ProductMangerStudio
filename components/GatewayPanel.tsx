import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  GATEWAY_PROTOCOL_OPTIONS, GATEWAY_CHIP_OPTIONS, GATEWAY_NETWORK_INTERFACE_OPTIONS,
  GATEWAY_SHARED_CONNECTOR_OPTIONS, GATEWAY_DIFFERENT_CONNECTOR_OPTIONS, GATEWAY_CAN_PROTOCOL_OPTIONS,
  EXPLANATION_DICTIONARIES,
  GatewayIcon
} from '../constants.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { usePermission } from '../context/PermissionContext.tsx';
import { PanelType } from '../types.ts';

interface SelectOption { value: string; label: string; }

const SelectInput: React.FC<{ id: string; label: string; value: string; options: SelectOption[]; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; placeholder?: string; }> = ({ id, label, value, options, onChange, placeholder }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-600 mb-1">{label}</label>
    <select id={id} value={value} onChange={onChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm appearance-none bg-[url('data:image/svg+xml;charset=UTF-8,%3csvg_xmlns=%27http://www.w3.org/2000/svg%27_viewBox=%270_0_24_24%27_fill=%27none%27_stroke=%27currentColor%27_stroke-width=%272%27_stroke-linecap=%27round%27_stroke-linejoin=%27round%27%3e%3cpolyline_points=%276_9_12_15_18_9%27%3e%3c/polyline%3e%3c/svg%3e')] bg-no-repeat bg-right_0.75rem_center bg-[length:1.1em]">
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

const defaultFormState = {
  protocol: '', chip: 'T', networkInterface: '', sameInterfaceCheck: false,
  sharedConnector: '', powerConnector: '', canConnector: '', canProtocol: ''
};

const GatewayPanel: React.FC<{ initialState?: any }> = ({ initialState }) => {
  const [formState, setFormState] = useState(() => {
    if (initialState) return initialState;
    const saved = localStorage.getItem(`naming_state_${PanelType.Gateway}`);
    return saved ? JSON.parse(saved) : defaultFormState;
  });

  useEffect(() => {
    if (!initialState) {
      localStorage.setItem(`naming_state_${PanelType.Gateway}`, JSON.stringify(formState));
    }
  }, [formState, initialState]);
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
    const { id, value, type } = e.target;
    const key = id.replace('gateway-', '');
    const isCheckbox = type === 'checkbox';
    const val = isCheckbox ? (e.target as HTMLInputElement).checked : value;
    setFormState(prevState => {
      const newState = { ...prevState, [key]: val };
      if (key === 'sameInterfaceCheck') {
        if (val) {
          newState.powerConnector = '';
          newState.canConnector = '';
        } else {
          newState.sharedConnector = '';
        }
      }
      return newState;
    });
  };

  const hardwareConfig = useMemo(() => {
    const { protocol, chip, networkInterface, sameInterfaceCheck, sharedConnector, powerConnector, canConnector } = formState;
    const chipPart = protocol === 'PN' ? chip : '';
    const interfacePart = sameInterfaceCheck ? sharedConnector : `${powerConnector}${canConnector}`;
    return networkInterface && interfacePart ? `${chipPart}${networkInterface}${interfacePart}` : '';
  }, [formState]);

  const generateContent = useCallback(() => {
    const { protocol, canProtocol } = formState;
    if (!protocol || !hardwareConfig || !canProtocol) {
      setGeneratedName('请填写所有必填字段!');
      setProductName('');
      setExplanation(null);
      return;
    }
    const name = `${protocol}-${hardwareConfig}-${canProtocol}`;
    setGeneratedName(name);
    setProductName('网关箱');

    const dict = EXPLANATION_DICTIONARIES.gateway;
    let chipCode = '', networkInterfaceCode = '', interfacePartStr = '';
    if (protocol === 'PN') {
      chipCode = hardwareConfig.substring(0, 1);
      networkInterfaceCode = hardwareConfig.substring(1, 2);
      interfacePartStr = hardwareConfig.substring(2);
    } else {
      networkInterfaceCode = hardwareConfig.substring(0, 1);
      interfacePartStr = hardwareConfig.substring(1);
    }
    setExplanation(
      <ul className="text-sm space-y-2">
        <li><strong className="w-28 inline-block">协议类型:</strong> {dict.protocol[protocol as keyof typeof dict.protocol]} ({protocol})</li>
        <li><strong className="w-28 inline-block">硬件配置:</strong> {hardwareConfig}</li>
        {chipCode && <li className="pl-4"><strong className="w-24 inline-block">- 芯片:</strong> {dict.chip[chipCode as keyof typeof dict.chip]} ({chipCode})</li>}
        <li className="pl-4"><strong className="w-24 inline-block">- 网络接口:</strong> {dict.networkInterface[networkInterfaceCode as keyof typeof dict.networkInterface]} ({networkInterfaceCode})</li>
        {formState.sameInterfaceCheck ? (
          <li className="pl-4"><strong className="w-24 inline-block">- 共用接口:</strong> {dict.connector[interfacePartStr as keyof typeof dict.connector]} ({interfacePartStr})</li>
        ) : (
          <>
            <li className="pl-4"><strong className="w-24 inline-block">- 供电接口:</strong> {dict.connector[interfacePartStr[0] as keyof typeof dict.connector]} ({interfacePartStr[0]})</li>
            <li className="pl-4"><strong className="w-24 inline-block">- CAN接口:</strong> {dict.connector[interfacePartStr[1] as keyof typeof dict.connector]} ({interfacePartStr[1]})</li>
          </>
        )}
        <li><strong className="w-28 inline-block">CAN协议:</strong> {dict.canProtocol[canProtocol as keyof typeof dict.canProtocol]} ({canProtocol})</li>
      </ul>
    );
  }, [formState, hardwareConfig]);

  useEffect(() => {
    generateContent();
  }, [formState, hardwareConfig, generateContent]);

  const handleAddToLibrary = () => {
    if (permissionMode === 'view') {
      alert('请切换到编辑模式以添加型号到库。');
      return;
    }
    if (isError) {
      alert('无法添加，请先完成所有必填项。');
      return;
    }
    addToLibrary({
      panelType: PanelType.Gateway,
      formState,
      generatedName,
      productName,
      brand,
    });
  };

  const isError = generatedName.includes('请填写');

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-800 pb-2 mb-6 border-b-2 border-orange-500 inline-block">网关配置</h1>
        <div className="space-y-4">
          <SelectInput id="gateway-protocol" label="协议类型" value={formState.protocol} options={GATEWAY_PROTOCOL_OPTIONS} onChange={handleFormChange} placeholder="-- 请选择 --" />
          {formState.protocol === 'PN' && <SelectInput id="gateway-chip" label="芯片类型" value={formState.chip} options={GATEWAY_CHIP_OPTIONS} onChange={handleFormChange} />}
          <SelectInput id="gateway-networkInterface" label="网络接口" value={formState.networkInterface} options={GATEWAY_NETWORK_INTERFACE_OPTIONS} onChange={handleFormChange} placeholder="-- 请选择 --" />
          <div className="border-t pt-4 mt-4">
            <label className="flex items-center cursor-pointer text-sm font-medium text-gray-700">
              <input type="checkbox" id="gateway-sameInterfaceCheck" checked={formState.sameInterfaceCheck} onChange={handleFormChange} className="opacity-0 w-0 h-0" />
              <span className={`relative h-5 w-5 rounded border-2 mr-3 transition-colors ${formState.sameInterfaceCheck ? 'bg-orange-500 border-orange-500' : 'bg-gray-200 border-gray-300'}`}>
                {formState.sameInterfaceCheck && <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-3 border-r-2 border-b-2 border-white transform rotate-45"></span>}
              </span>
              供电与CAN通讯共用接口
            </label>
          </div>
          {formState.sameInterfaceCheck ? (
            <SelectInput id="gateway-sharedConnector" label="共用接口形式" value={formState.sharedConnector} options={GATEWAY_SHARED_CONNECTOR_OPTIONS} onChange={handleFormChange} placeholder="-- 请选择 --" />
          ) : (
            <>
              <SelectInput id="gateway-powerConnector" label="供电接口" value={formState.powerConnector} options={GATEWAY_DIFFERENT_CONNECTOR_OPTIONS} onChange={handleFormChange} placeholder="-- 请选择 --" />
              <SelectInput id="gateway-canConnector" label="CAN通讯接口" value={formState.canConnector} options={GATEWAY_DIFFERENT_CONNECTOR_OPTIONS} onChange={handleFormChange} placeholder="-- 请选择 --" />
            </>
          )}
          <SelectInput id="gateway-canProtocol" label="CAN 协议类型" value={formState.canProtocol} options={GATEWAY_CAN_PROTOCOL_OPTIONS} onChange={handleFormChange} placeholder="-- 请选择 --" />
          <div className="border-t pt-4 mt-4">
            <label htmlFor="gateway-hardwareConfig" className="block text-sm font-medium text-gray-700 mb-2">硬件配置组合 (自动生成)</label>
            <input type="text" id="gateway-hardwareConfig" readOnly value={hardwareConfig} placeholder="根据以上选项自动生成" className="w-full p-3 border border-gray-300 rounded-lg bg-gray-100" />
          </div>
        </div>
      </section>
      <section className="bg-gray-50 p-6 rounded-lg flex flex-col border border-gray-200">
        <div className="text-center mb-6">
          <GatewayIcon className="w-10 h-10 mx-auto text-orange-500" />
          <div className="text-base font-semibold mt-2 text-orange-600">工业网关命名系统</div>
        </div>
        <div className="flex-grow flex flex-col justify-center">
          <h2 className="text-xl font-bold text-gray-800 pb-2 mb-5 border-b-2 border-orange-500 inline-block">生成结果</h2>
          {isError ? (
            <div className="bg-red-50 border-red-200 text-red-700 p-4 rounded-lg border font-mono text-lg font-bold text-center break-all flex items-center justify-center">
              {generatedName}
            </div>
          ) : (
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
                <label htmlFor="gateway-brand-input" className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品牌 (Brand)</label>
                <input type="text" id="gateway-brand-input" value={brand} onChange={(e) => setBrand(e.target.value)} className="text-lg bg-transparent focus:outline-none w-full p-0 font-bold font-mono" />
              </div>
            </div>
          )}
          <button
            onClick={handleAddToLibrary}
            disabled={isError || permissionMode === 'view'}
            title={permissionMode === 'view' ? '需要编辑权限' : '添加到产品库'}
            className="w-full bg-orange-500 text-white font-bold py-3 px-4 rounded-lg hover:bg-orange-600 transition-colors duration-200 flex items-center justify-center gap-2 mt-4 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
            添加到库
          </button>
          <div className="bg-white p-4 rounded-lg border border-gray-200 mt-6">
            <h4 className="text-base font-semibold mb-3 text-orange-600">命名规则说明</h4>
            {explanation || <ul className="text-sm space-y-2">
              <li className="flex"><strong>格式:</strong> [协议]-[硬件配置]-[CAN协议]</li>
              <li className="flex"><strong>协议:</strong> EC / PN / EIP</li>
              <li className="flex"><strong>硬件配置:</strong> [芯片(可选)][网络接口][接口形式]</li>
              <li className="flex"><strong>CAN协议:</strong> CO / CC</li>
            </ul>}
          </div>
        </div>
      </section>
    </div>
  );
};

export default GatewayPanel;
