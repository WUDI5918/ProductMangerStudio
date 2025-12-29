import React, { useState, useEffect, useCallback } from 'react';
import {
  DRIVER_CARD_TYPE_OPTIONS, DRIVER_DRIVE_TYPE_OPTIONS, DRIVER_POWER_OPTIONS,
  DRIVER_POWER_INTERFACE_OPTIONS, DRIVER_PHOTO_INTERFACE_OPTIONS, DRIVER_DRIVE_OBJECT_OPTIONS,
  DRIVER_CONTROL_TYPE_OPTIONS, DRIVER_DRIVE_COUNT_OPTIONS, DRIVER_PROTECTION_LEVEL_OPTIONS,
  DRIVER_LOGO_OPTIONS, DRIVER_MOTOR_BRANDS, DRIVER_FINAL_OPTIONS, EXPLANATION_DICTIONARIES, DriverCardIcon
} from '../constants.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { usePermission } from '../context/PermissionContext.tsx';
import { PanelType } from '../types.ts';

interface SelectOption { value: string; label: string; }

interface FormState {
  cardType: 'P' | 'B'; driveType: string; power: string; powerInterface: string; photoInterface: string;
  driveObject: 'I' | 'E'; controlType: string; driveCount: string; protectionLevel: string;
  logoInclude: string; motorBrand: string; finalOption: string;
}

const defaultFormState: FormState = {
  cardType: 'P', driveType: 'S', power: '200', powerInterface: 'J', photoInterface: 'R',
  driveObject: 'I', controlType: 'I', driveCount: '1', protectionLevel: '1', logoInclude: '0',
  motorBrand: 'ST', finalOption: 'N',
};

const getOptionLabel = (options: SelectOption[], value: string) => options.find(o => o.value === value)?.label.split(' (')[0] || '';

const SelectInput: React.FC<{ id: string; label: string; value: string; options: SelectOption[]; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void; }> = ({ id, label, value, options, onChange }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-600 mb-1">{label}</label>
    <select id={id} value={value} onChange={onChange} className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm appearance-none bg-[url('data:image/svg+xml;charset=UTF-8,%3csvg_xmlns=%27http://www.w3.org/2000/svg%27_viewBox=%270_0_24_24%27_fill=%27none%27_stroke=%27currentColor%27_stroke-width=%272%27_stroke-linecap=%27round%27_stroke-linejoin=%27round%27%3e%3cpolyline_points=%276_9_12_15_18_9%27%3e%3c/polyline%3e%3c/svg%3e')] bg-no-repeat bg-right_0.75rem_center bg-[length:1.1em]">
      {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
    </select>
  </div>
);

const DriverCardPanel: React.FC<{ initialState?: any }> = ({ initialState }) => {
  const [formState, setFormState] = useState<FormState>(() => {
    if (initialState) return initialState;
    const saved = localStorage.getItem(`naming_state_${PanelType.DriverCard}`);
    return saved ? JSON.parse(saved) : defaultFormState;
  });

  useEffect(() => {
    if (!initialState) {
      localStorage.setItem(`naming_state_${PanelType.DriverCard}`, JSON.stringify(formState));
    }
  }, [formState, initialState]);
  const [generatedName, setGeneratedName] = useState('');
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('济南威图');
  const [explanation, setExplanation] = useState<React.ReactNode>(null);
  const { addToLibrary } = useLibrary();
  const { permissionMode } = usePermission();

  const [currentPowerOptions, setCurrentPowerOptions] = useState(DRIVER_POWER_OPTIONS[formState.cardType]);
  const [currentMotorBrandOptions, setCurrentMotorBrandOptions] = useState(formState.cardType === 'P' ? DRIVER_MOTOR_BRANDS.P : DRIVER_MOTOR_BRANDS.B[formState.driveObject]);
  const [currentFinalOptions, setCurrentFinalOptions] = useState(DRIVER_FINAL_OPTIONS[formState.cardType]);

  const handleFormChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const { id, value } = e.target;
    const key = id.replace('driver-', '');

    setFormState(prevState => {
      const newState = { ...prevState, [key]: value as any };

      if (key === 'cardType' || key === 'driveObject') {
        const { cardType, driveObject } = newState;
        const newPowerOptions = DRIVER_POWER_OPTIONS[cardType];
        const newFinalOptions = DRIVER_FINAL_OPTIONS[cardType];
        const newMotorBrandOptions = cardType === 'P' ? DRIVER_MOTOR_BRANDS.P : DRIVER_MOTOR_BRANDS.B[driveObject];

        return {
          ...newState,
          power: newPowerOptions[0].value,
          finalOption: newFinalOptions[0].value,
          motorBrand: newMotorBrandOptions[0].value,
        };
      }
      return newState;
    });
  };

  useEffect(() => {
    const { cardType, driveObject } = formState;
    setCurrentPowerOptions(DRIVER_POWER_OPTIONS[cardType]);
    setCurrentFinalOptions(DRIVER_FINAL_OPTIONS[cardType]);
    setCurrentMotorBrandOptions(cardType === 'P' ? DRIVER_MOTOR_BRANDS.P : DRIVER_MOTOR_BRANDS.B[driveObject]);
  }, [formState.cardType, formState.driveObject]);

  const numberToChinese = (num: string) => {
    const chinese = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
    return num.split('').map(char => chinese[parseInt(char)]).join('');
  };

  const generateContent = useCallback(() => {
    const { cardType, driveType, power, powerInterface, photoInterface, driveObject, controlType, driveCount, protectionLevel, logoInclude, motorBrand, finalOption } = formState;
    const driveObjectCode = cardType === 'P' ? 'N' : driveObject;
    const name = `${cardType}${driveType}${power}-${powerInterface}${photoInterface}${driveObjectCode}${controlType}${driveCount}${protectionLevel}${logoInclude}-${motorBrand}${finalOption}`;
    setGeneratedName(name);
    setProductName(`一拖${numberToChinese(driveCount)}驱动卡`);

    const finalOptionLabel = cardType === 'B' ? '专用类型' : '是否含散热片';
    setExplanation(
      <ul className="text-sm space-y-1">
        {[
          { label: '类型', value: getOptionLabel(DRIVER_CARD_TYPE_OPTIONS, cardType), code: cardType },
          { label: '驱动形式', value: getOptionLabel(DRIVER_DRIVE_TYPE_OPTIONS, driveType), code: driveType },
          { label: '功率', value: `${power}W`, code: power },
          { label: '动力接口', value: getOptionLabel(DRIVER_POWER_INTERFACE_OPTIONS, powerInterface), code: powerInterface },
          { label: '光电接口', value: getOptionLabel(DRIVER_PHOTO_INTERFACE_OPTIONS, photoInterface), code: photoInterface },
          { label: '驱动对象', value: EXPLANATION_DICTIONARIES.driver.driveObject[driveObjectCode as keyof typeof EXPLANATION_DICTIONARIES.driver.driveObject], code: driveObjectCode },
          { label: '控制类型', value: getOptionLabel(DRIVER_CONTROL_TYPE_OPTIONS, controlType), code: controlType },
          { label: '驱动数量', value: `一拖${numberToChinese(driveCount)}`, code: driveCount },
          { label: '防护等级', value: getOptionLabel(DRIVER_PROTECTION_LEVEL_OPTIONS, protectionLevel), code: protectionLevel },
          { label: '含Logo', value: getOptionLabel(DRIVER_LOGO_OPTIONS, logoInclude), code: logoInclude },
          { label: '电机品牌', value: getOptionLabel(currentMotorBrandOptions, motorBrand) + (formState.driveObject === 'E' && motorBrand === 'S' ? ' (适用于德玛、富兴、曼巴)' : ''), code: motorBrand },
          { label: finalOptionLabel, value: getOptionLabel(currentFinalOptions, finalOption), code: finalOption },
        ].map(({ label, value, code }) => (
          <li key={label} className="flex items-start"><strong className="w-24 shrink-0">{label}:</strong> <span>{value} ({code})</span></li>
        ))}
      </ul>
    );
  }, [formState, currentMotorBrandOptions, currentFinalOptions]);

  useEffect(() => {
    generateContent();
  }, [formState, generateContent]);

  const handleAddToLibrary = () => {
    if (permissionMode === 'view') {
      alert('请切换到编辑模式以添加型号到库。');
      return;
    }
    addToLibrary({
      panelType: PanelType.DriverCard,
      formState,
      generatedName,
      productName,
      brand,
    });
  };

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-800 pb-2 mb-6 border-b-2 border-orange-500 inline-block">驱动卡配置</h1>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <SelectInput id="driver-cardType" label="类型" value={formState.cardType} options={DRIVER_CARD_TYPE_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="driver-driveType" label="驱动形式" value={formState.driveType} options={DRIVER_DRIVE_TYPE_OPTIONS} onChange={handleFormChange} />
          </div>
          <SelectInput id="driver-power" label="功率 (W)" value={formState.power} options={currentPowerOptions} onChange={handleFormChange} />
          <div className="grid grid-cols-2 gap-4">
            <SelectInput id="driver-powerInterface" label="动力接口" value={formState.powerInterface} options={DRIVER_POWER_INTERFACE_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="driver-photoInterface" label="光电接口" value={formState.photoInterface} options={DRIVER_PHOTO_INTERFACE_OPTIONS} onChange={handleFormChange} />
          </div>
          {formState.cardType === 'B' && <SelectInput id="driver-driveObject" label="驱动对象" value={formState.driveObject} options={DRIVER_DRIVE_OBJECT_OPTIONS} onChange={handleFormChange} />}
          <div className="grid grid-cols-2 gap-4">
            <SelectInput id="driver-controlType" label="控制类型" value={formState.controlType} options={DRIVER_CONTROL_TYPE_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="driver-driveCount" label="驱动数量" value={formState.driveCount} options={DRIVER_DRIVE_COUNT_OPTIONS} onChange={handleFormChange} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <SelectInput id="driver-protectionLevel" label="防护等级" value={formState.protectionLevel} options={DRIVER_PROTECTION_LEVEL_OPTIONS} onChange={handleFormChange} />
            <SelectInput id="driver-logoInclude" label="是否含Logo" value={formState.logoInclude} options={DRIVER_LOGO_OPTIONS} onChange={handleFormChange} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <SelectInput id="driver-motorBrand" label="电机品牌" value={formState.motorBrand} options={currentMotorBrandOptions} onChange={handleFormChange} />
            <SelectInput id="driver-finalOption" label={formState.cardType === 'B' ? '专用类型' : '是否含散热片'} value={formState.finalOption} options={currentFinalOptions} onChange={handleFormChange} />
          </div>
        </div>
      </section>
      <section className="bg-gray-50 p-6 rounded-lg flex flex-col border border-gray-200">
        <div className="text-center mb-6">
          <DriverCardIcon className="w-10 h-10 mx-auto text-orange-500" />
          <div className="text-base font-semibold mt-2 text-orange-600">驱动卡命名系统</div>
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
              <label htmlFor="driver-brand-input" className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品牌 (Brand)</label>
              <input type="text" id="driver-brand-input" value={brand} onChange={(e) => setBrand(e.target.value)} className="text-lg bg-transparent focus:outline-none w-full p-0 font-bold font-mono" />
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
            <h4 className="text-base font-semibold mb-3 text-orange-600">命名规则分解</h4>
            {explanation}
          </div>
        </div>
      </section>
    </div>
  );
};

export default DriverCardPanel;
