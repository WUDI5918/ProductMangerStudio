import React, { useState, useEffect } from 'react';
import { X, Sparkles, Key, Check, Eye, EyeOff, Bot, Zap, Settings2, ExternalLink, Cpu } from 'lucide-react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

export type AIProvider = 'deepseek' | 'gemini';

export interface AISettings {
    provider: AIProvider;
    deepseekApiKey: string;
    geminiApiKey: string;
    componentGenerationMode: 'single_tab' | 'multi_tab';
}

const DEFAULT_SETTINGS: AISettings = {
    provider: 'deepseek',
    deepseekApiKey: '',
    geminiApiKey: '',
    componentGenerationMode: 'multi_tab'
};

const STORAGE_KEY = 'ai_settings';

// 获取保存的 AI 设置
export function getAISettings(): AISettings {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            return { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
        }
    } catch (e) {
        console.error('Failed to load AI settings:', e);
    }
    return DEFAULT_SETTINGS;
}

// 保存 AI 设置
export function saveAISettings(settings: AISettings): void {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
        console.error('Failed to save AI settings:', e);
    }
}

// 检查 AI 是否已配置
export function isAIConfigured(): boolean {
    const settings = getAISettings();
    if (settings.provider === 'deepseek') {
        return !!settings.deepseekApiKey;
    }
    return !!settings.geminiApiKey;
}

// 获取当前 API Key
export function getCurrentApiKey(): string {
    const settings = getAISettings();
    if (settings.provider === 'deepseek') {
        return settings.deepseekApiKey;
    }
    return settings.geminiApiKey;
}

interface AISettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const ModelCard = ({
    active,
    onClick,
    icon,
    title,
    desc,
    badge
}: {
    active: boolean;
    onClick: () => void;
    icon: React.ReactNode;
    title: string;
    desc: string;
    badge?: string;
}) => (
    <button
        onClick={onClick}
        className={`relative p-4 rounded-xl border transition-all duration-200 text-left w-full group ${active
            ? 'border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20 shadow-sm'
            : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 bg-white'
            }`}
    >
        {active && (
            <div className="absolute top-2 right-2 w-4 h-4 bg-blue-600 rounded-full flex items-center justify-center animate-in zoom-in">
                <Check className="h-2.5 w-2.5 text-white" />
            </div>
        )}
        <div className={`mb-3 ${active ? 'text-blue-600' : 'text-gray-400 group-hover:text-gray-600'}`}>
            {icon}
        </div>
        <div className="font-bold text-gray-900 text-sm mb-0.5 flex items-center gap-2">
            {title}
            {badge && <span className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded font-medium border border-gray-200">{badge}</span>}
        </div>
        <div className="text-xs text-gray-500 font-medium">{desc}</div>
    </button>
);

export const AISettingsModal: React.FC<AISettingsModalProps> = ({ isOpen, onClose }) => {
    const [settings, setSettings] = useState<AISettings>(getAISettings);
    const [showKey, setShowKey] = useState(false);
    const [saved, setSaved] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setSettings(getAISettings());
            setSaved(false);
            setShowKey(false);
        }
    }, [isOpen]);

    const handleSave = () => {
        saveAISettings(settings);
        setSaved(true);
        setTimeout(() => {
            onClose();
        }, 600);
    };

    const isCurrentKeyEmpty = () => {
        return settings.provider === 'deepseek' ? !settings.deepseekApiKey : !settings.geminiApiKey;
    };

    useModalScrollLock(isOpen);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/40 z-[100] flex items-center justify-center p-6 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden animate-in zoom-in-95 duration-200">

                {/* 简洁头部 */}
                <div className="px-6 pt-6 pb-2 flex justify-between items-start">
                    <div>
                        <h2 className="text-lg font-black text-gray-900 flex items-center gap-2">
                            <Settings2 className="h-5 w-5 text-gray-900" />
                            AI 引擎配置
                        </h2>
                        <p className="text-xs text-gray-500 mt-1 font-medium">选择驱动产品分析的 AI 模型</p>
                    </div>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-gray-900 hover:bg-gray-100 p-1.5 rounded-full transition-all"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="p-6 space-y-6">
                    {/* 模型选择区 */}
                    <div className="grid grid-cols-2 gap-3">
                        <ModelCard
                            active={settings.provider === 'deepseek'}
                            onClick={() => setSettings(s => ({ ...s, provider: 'deepseek' }))}
                            icon={<Bot className="h-6 w-6" />}
                            title="DeepSeek"
                            desc="中文理解更优"
                            badge="推荐"
                        />
                        <ModelCard
                            active={settings.provider === 'gemini'}
                            onClick={() => setSettings(s => ({ ...s, provider: 'gemini' }))}
                            icon={<Zap className="h-6 w-6" />}
                            title="Gemini"
                            desc="响应速度极快"
                        />
                    </div>

                    {/* 动态输入区 */}
                    <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                        <div className="flex justify-between items-center mb-2">
                            <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5">
                                <Key className="h-3.5 w-3.5 text-blue-600" />
                                {settings.provider === 'deepseek' ? 'DeepSeek' : 'Gemini'} API Key
                            </label>
                            <a
                                href={settings.provider === 'deepseek' ? "https://platform.deepseek.com/api_keys" : "https://makersuite.google.com/app/apikey"}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[10px] text-gray-400 hover:text-blue-600 font-medium flex items-center gap-0.5 transition-colors hover:underline"
                            >
                                去获取 Key <ExternalLink className="h-3 w-3" />
                            </a>
                        </div>

                        <div className="relative group">
                            <input
                                type={showKey ? 'text' : 'password'}
                                value={settings.provider === 'deepseek' ? settings.deepseekApiKey : settings.geminiApiKey}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    setSettings(s => ({
                                        ...s,
                                        [settings.provider === 'deepseek' ? 'deepseekApiKey' : 'geminiApiKey']: val
                                    }));
                                }}
                                placeholder={settings.provider === 'deepseek' ? "sk-..." : "AIza..."}
                                className="w-full pl-4 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 outline-none transition-all font-mono text-xs text-gray-800"
                            />
                            <button
                                type="button"
                                onClick={() => setShowKey(!showKey)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-1 rounded-md hover:bg-gray-100 transition-colors"
                            >
                                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                        </div>

                        {isCurrentKeyEmpty() && (
                            <p className="text-[10px] text-amber-600 mt-2 flex items-center gap-1 animate-pulse">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 inline-block" />
                                尚未配置密钥，AI 功能将不可用
                            </p>
                        )}
                    </div>

                    {/* 生成策略设置 */}
                    <div>
                        <label className="text-xs font-bold text-gray-700 flex items-center gap-1.5 mb-3">
                            <Cpu className="h-3.5 w-3.5 text-blue-600" />
                            组件生成策略
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={() => setSettings(s => ({ ...s, componentGenerationMode: 'single_tab' }))}
                                className={`p-3 rounded-xl border text-left transition-all ${settings.componentGenerationMode === 'single_tab'
                                    ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium ring-1 ring-blue-600/20'
                                    : 'border-gray-200 hover:bg-gray-50 text-gray-600'
                                    }`}
                            >
                                <div className="text-xs font-bold mb-1">统一标签页</div>
                                <div className="text-[10px] opacity-80 leading-tight">所有组件归入“技术参数”</div>
                            </button>
                            <button
                                onClick={() => setSettings(s => ({ ...s, componentGenerationMode: 'multi_tab' }))}
                                className={`p-3 rounded-xl border text-left transition-all ${settings.componentGenerationMode === 'multi_tab'
                                    ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium ring-1 ring-blue-600/20'
                                    : 'border-gray-200 hover:bg-gray-50 text-gray-600'
                                    }`}
                            >
                                <div className="text-xs font-bold mb-1">智能分标签</div>
                                <div className="text-[10px] opacity-80 leading-tight">AI 自动分类标签页名称</div>
                            </button>
                        </div>
                    </div>
                </div>

                {/* 底部按钮 */}
                <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-xs font-bold text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors"
                    >
                        取消
                    </button>
                    <button
                        onClick={handleSave}
                        className={`px-6 py-2 text-xs font-bold text-white rounded-lg shadow-lg transition-all flex items-center gap-1.5 ${saved
                            ? 'bg-green-600 scale-105 shadow-green-500/20'
                            : 'bg-blue-600 hover:bg-blue-700 hover:scale-105 active:scale-95 shadow-blue-500/20'
                            }`}
                    >
                        {saved ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5 text-blue-200" />}
                        {saved ? '已保存' : '保存配置'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AISettingsModal;
