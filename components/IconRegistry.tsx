import { Folder, CircuitBoard, Cpu, Award, ShieldCheck, HardDrive, Plug, Code, Terminal, FileText, BookOpen, Zap, Wifi, Activity, Box } from 'lucide-react';
import React from 'react';

export const TAB_ICON_OPTIONS = [
    { id: 'Folder', icon: Folder, label: 'Default' },
    { id: 'CircuitBoard', icon: CircuitBoard, label: 'PCB' },
    { id: 'Cpu', icon: Cpu, label: 'Chip' },
    { id: 'Award', icon: Award, label: 'Cert' },
    { id: 'ShieldCheck', icon: ShieldCheck, label: 'Secure' },
    { id: 'HardDrive', icon: HardDrive, label: 'Storage' },
    { id: 'Plug', icon: Plug, label: 'Conn' },
    { id: 'Code', icon: Code, label: 'Code' },
    { id: 'Terminal', icon: Terminal, label: 'Term' },
    { id: 'FileText', icon: FileText, label: 'Doc' },
    { id: 'BookOpen', icon: BookOpen, label: 'Manual' },
    { id: 'Zap', icon: Zap, label: 'Power' },
    { id: 'Wifi', icon: Wifi, label: 'Wireless' },
    { id: 'Activity', icon: Activity, label: 'Test' },
    { id: 'Box', icon: Box, label: '3D' },
];

export const TabIconMap = TAB_ICON_OPTIONS.reduce((acc, curr) => {
    acc[curr.id] = curr.icon;
    return acc;
}, {} as Record<string, React.ComponentType<{ className?: string, size?: number | string }>>);
