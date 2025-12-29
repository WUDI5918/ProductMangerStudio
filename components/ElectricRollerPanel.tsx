import React, { useState, useEffect, useCallback } from 'react';
import {
  ROLLER_TYPE_OPTIONS, ROLLER_DIAMETER_OPTIONS, ROLLER_TRANSMISSION_TYPE_OPTIONS,
  ROLLER_MATERIAL_OPTIONS, ROLLER_INSTALLATION_OPTIONS, ROLLER_GEAR_RATIO_OPTIONS,
  ROLLER_ELECTRICAL_VOLTAGE_OPTIONS, ROLLER_ELECTRICAL_CONNECTION_OPTIONS,
  EXPLANATION_DICTIONARIES, ElectricRollerIcon
} from '../constants';
import { useLibrary } from '../context/LibraryContext';
import { usePermission } from '../context/PermissionContext';
import { useToast } from '../context/ToastContext';
import { PanelType } from '../types';

interface SelectOption { value: string; label: string; }
interface CheckboxOption { value: string; label: string; }

const SelectInput: React.FC<{
  id: string; label: string; value: string; options: SelectOption[];
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
}> = ({ id, label, value, options, onChange }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-600 mb-1">{label}</label>
    <select id={id} value={value} onChange={onChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm">
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

const CheckboxInput: React.FC<{
  id: string; label: string; checked: boolean;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}> = ({ id, label, checked, onChange }) => (
    <div className="flex items-center">
        <input id={id} type="checkbox" checked={checked} onChange={onChange} className="h-4 w-4 text-orange-600 border-gray-300 rounded focus:ring-orange-500" />
        <label htmlFor={id} className="ml-2 block text-sm text-gray-900">{label}</label>
    </div>
);


const defaultFormState = {
  rollerType: 'IDR',
  diameter: '50',
  transmissionType: 'W',
  material: 'Z',
  installation: 'S',
  gearRatio: '18',
  installationSize: '520',
  voltage: '24',
  connection: 'J',
  antiStatic: false,
};

const ElectricRollerPanel: React.FC<{ initialState?: any }> = ({ initialState }) => {
  const [formState, setFormState] = useState(initialState || defaultFormState);
  const [generatedName, setGeneratedName] = useState('');
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('兰剑');
  const [explanation, setExplanation] = useState<React.ReactNode>(null);
  const { addToLibrary } = useLibrary();
  const { permissionMode } = usePermission();
  const { addToast } = useToast();

  useEffect(() => {
    if (initialState) {
      setFormState(initialState);
    }
  }, [initialState]);

  const handleFormChange = (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
    const { id, value, type } = e.target;
    const key = id.replace('roller-', '');
    const isCheckbox = type === 'checkbox';

    setFormState(prevState => ({
      ...prevState,
      [key]: isCheckbox ? (e.target as HTMLInputElement).checked : value
    }));
  };

  const generateContent = useCallback(() => {
    const {
      rollerType, diameter, transmissionType, material, installation,
      gearRatio, installationSize, voltage, connection, antiStatic
    } = formState;

    const transmissionPart = `${transmissionType}${material}${installation}${gearRatio}`;
    const electricalPart = `${voltage}${connection}${antiStatic ? 'F' : ''}`;
    const name = `${rollerType}-${diameter}-${transmissionPart}-${installationSize}-${electricalPart}`;

    setGeneratedName(name);
    setProductName('电动辊筒');

    const dict = EXPLANATION_DICTIONARIES.electricRoller;
    setExplanation(
      <ul className="text-sm space-y-2">
        <li><strong>辊筒类型:</strong> {dict.type[rollerType as keyof typeof dict.type]} ({rollerType})</li>
        <li><strong>辊筒外径:</strong> {dict.diameter[diameter as keyof typeof dict.diameter]} ({diameter})</li>
        <li><strong>传动类型:</strong> {dict.transmission[transmissionType as keyof typeof dict.transmission]} ({transmissionType})</li>
        <li><strong>辊筒材质:</strong> {dict.material[material as keyof typeof dict.material]} ({material})</li>
        <li><strong>安装方式:</strong> {dict.installation[installation as keyof typeof dict.installation]} ({installation})</li>
        <li><strong>齿轮比:</strong> {gearRatio}</li>
        <li><strong>安装尺寸:</strong> {installationSize}mm</li>
        <li><strong>供电电压:</strong> {dict.voltage[voltage as keyof typeof dict.voltage]} ({voltage})</li>
        <li><strong>连接形式:</strong> {dict.connection[connection as keyof typeof dict.connection]} ({connection})</li>
        <li><strong>防静电:</strong> {antiStatic ? '是 (F)' : '否'}</li>
      </ul>
    );
  }, [formState]);

  useEffect(() => {
    generateContent();
  }, [formState, generateContent]);

  const handleAddToLibrary = () => {
    if (permissionMode === 'view') {
        addToast('请切换到编辑模式以添加型号到库。', 'info');
        return;
    }
    addToLibrary({
      panelType: PanelType.ElectricRoller,
      formState,
      generatedName,
      productName,
      brand
    });
  };

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-800 pb-2 mb-6 border-b-2 border-orange-500 inline-block">电动辊筒配置</h1>
        <div className="space-y-4">
          <SelectInput id="roller-rollerType" label="辊筒类型" value={formState.rollerType} options={ROLLER_TYPE_OPTIONS} onChange={handleFormChange} />
          <SelectInput id="roller-diameter" label="辊筒外径" value={formState.diameter} options={ROLLER_DIAMETER_OPTIONS} onChange={handleFormChange} />
          <SelectInput id="roller-transmissionType" label="传动类型" value={formState.transmissionType} options={ROLLER_TRANSMISSION_TYPE_OPTIONS} onChange={handleFormChange} />
          <SelectInput id="roller-material" label="辊筒材质" value={formState.material} options={ROLLER_MATERIAL_OPTIONS} onChange={handleFormChange} />
          <SelectInput id="roller-installation" label="安装方式" value={formState.installation} options={ROLLER_INSTALLATION_OPTIONS} onChange={handleFormChange} />
          <SelectInput id="roller-gearRatio" label="齿轮比" value={formState.gearRatio} options={ROLLER_GEAR_RATIO_OPTIONS} onChange={handleFormChange} />
          <div>
            <label htmlFor="roller-installationSize" className="block text-sm font-medium text-gray-600 mb-1">安装尺寸 (mm)</label>
            <input id="roller-installationSize" type="text" value={formState.installationSize} onChange={handleFormChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm" />
          </div>
          <SelectInput id="roller-voltage" label="供电电压" value={formState.voltage} options={ROLLER_ELECTRICAL_VOLTAGE_OPTIONS} onChange={handleFormChange} />
          <SelectInput id="roller-connection" label="连接形式" value={formState.connection} options={ROLLER_ELECTRICAL_CONNECTION_OPTIONS} onChange={handleFormChange} />
          <CheckboxInput id="roller-antiStatic" label="防静电" checked={formState.antiStatic} onChange={handleFormChange} />
        </div>
      </section>
      <section className="bg-gray-50 p-6 rounded-lg flex flex-col border border-gray-200">
        <div className="text-center mb-6">
          <ElectricRollerIcon className="w-10 h-10 mx-auto text-orange-500" />
          <div className="text-base font-semibold mt-2 text-orange-600">电动辊筒命名系统</div>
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
              <span className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品牌 (Brand)</span>
              <div className="relative">
                <select
                  id="roller-brand"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="appearance-none w-full bg-transparent text-lg font-bold font-mono focus:outline-none p-0"
                >
                  <option value="兰剑">兰剑</option>
                  <option value="曼巴">曼巴</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-orange-700">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                    <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
          <button
            onClick={handleAddToLibrary}
            disabled={permissionMode === 'view'}
            title={permissionMode === 'view' ? '需要编辑权限' : '添加到产品库'}
            className="w-full bg-orange-500 text-white font-bold py-3 px-4 rounded-lg hover:bg-orange-600 transition-colors duration-200 flex items-center justify-center gap-2 mt-4 disabled:bg-gray-400 disabled:cursor-not-allowed"
          >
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

export default ElectricRollerPanel;