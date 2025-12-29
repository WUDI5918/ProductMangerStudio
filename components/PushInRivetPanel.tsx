import React, { useState, useEffect, useCallback } from 'react';
import { EXPLANATION_DICTIONARIES, PushInRivetIcon } from '../constants.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { usePermission } from '../context/PermissionContext.tsx';
import { PanelType } from '../types.ts';

const TextInput: React.FC<{
  id: string; label: string; value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string; type?: string; addon?: string;
}> = ({ id, label, value, onChange, placeholder, type = 'text', addon }) => (
  <div>
    <label htmlFor={id} className={`block text-sm font-medium text-gray-600 mb-1`}>{label}</label>
    <div className="relative">
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 transition duration-150 bg-white shadow-sm pr-12"
        min="0"
      />
      {addon && <span className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500 pointer-events-none">{addon}</span>}
    </div>
  </div>
);

const defaultFormState = {
  holeDiameter: '10',
};

const PushInRivetPanel: React.FC<{ initialState?: any }> = ({ initialState }) => {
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

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    const key = id.replace('rivet-', '');
    setFormState(prevState => ({ ...prevState, [key]: value }));
  };

  const generateContent = useCallback(() => {
    const { holeDiameter } = formState;

    if (!holeDiameter || isNaN(Number(holeDiameter)) || Number(holeDiameter) <= 0) {
      setGeneratedName('请输入有效的孔径规格');
      setProductName('');
      setExplanation(null);
      return;
    }

    const name = `PZMD-${holeDiameter}`;
    setGeneratedName(name);
    setProductName('穿心膨胀铆钉');

    const dict = EXPLANATION_DICTIONARIES.pushInRivet;

    setExplanation(
      <ul className="text-sm space-y-2">
        <li>
            <code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded">PZMD</code> → 类型代号 ({dict.type['PZMD']})
        </li>
        <li>
            <code className="bg-gray-200 text-gray-800 px-1.5 py-0.5 rounded">{holeDiameter}</code> → 孔径规格 ({holeDiameter}mm)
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
     if (generatedName.includes('请输入')) {
      alert('无法添加，请输入有效的孔径规格。');
      return;
    }
    addToLibrary({
      panelType: PanelType.PushInRivet,
      formState,
      generatedName,
      productName,
      brand
    });
  };

  return (
    <div className="grid md:grid-cols-2 gap-8">
      <section>
        <h1 className="text-2xl font-bold text-gray-800 pb-2 mb-6 border-b-2 border-orange-500 inline-block">穿心膨胀铆钉配置</h1>
        <div className="space-y-4">
          <TextInput
            id="rivet-holeDiameter"
            label="孔径规格"
            type="number"
            value={formState.holeDiameter}
            onChange={handleFormChange}
            placeholder="例如: 10"
            addon="mm"
          />
        </div>
      </section>
      <section className="bg-gray-50 p-6 rounded-lg flex flex-col border border-gray-200">
        <div className="text-center mb-6">
          <PushInRivetIcon className="w-10 h-10 mx-auto text-orange-500" />
          <div className="text-base font-semibold mt-2 text-orange-600">穿心膨胀铆钉命名系统</div>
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
              <label htmlFor="rivet-brand-input" className="text-xs font-semibold text-orange-500/80 block uppercase tracking-wider">品牌 (Brand)</label>
              <input type="text" id="rivet-brand-input" value={brand} onChange={(e) => setBrand(e.target.value)} className="text-lg bg-transparent focus:outline-none w-full p-0 font-bold font-mono"/>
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

export default PushInRivetPanel;
