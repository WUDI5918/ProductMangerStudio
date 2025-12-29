import React, { Suspense } from 'react';
import { Canvas, useLoader } from '@react-three/fiber';
import { OrbitControls, Stage, useGLTF, Html } from '@react-three/drei';
import * as THREE from 'three';

interface ThreeDViewerProps {
    url: string;
}

const SupportedModel: React.FC<{ url: string; format?: string }> = ({ url, format }) => {
    const isStp = format === 'stp' || format === 'step';

    if (isStp) {
        // three.js does not have a lightweight client-side STP loader.
        // real STP support requires WASM (e.g. occt-import-js).
        return (
            <Html center>
                <div className="bg-white p-4 rounded shadow-lg text-center">
                    <p className="text-orange-600 font-bold">STP/STEP 格式预览不可用</p>
                    <p className="text-gray-500 text-sm mt-2">
                        浏览器端无法直接渲染 STP 文件。<br />
                        请先将其转换为 GLTF 或 OBJ 格式。
                    </p>
                </div>
            </Html>
        );
    }

    // Default to GLTF
    const { scene } = useGLTF(url);
    return <primitive object={scene} />;
};


const ThreeDViewer: React.FC<ThreeDViewerProps & { format?: string }> = ({ url, format }) => {
    return (
        <div className="w-full h-full bg-gray-900 rounded-lg overflow-hidden">
            <Canvas shadows dpr={[1, 2]} camera={{ fov: 50 }}>
                <Suspense fallback={<Html center><div className="text-white">加载中...</div></Html>}>
                    <Stage environment="city" intensity={0.6}>
                        <SupportedModel url={url} format={format} />
                    </Stage>
                </Suspense>
                <OrbitControls autoRotate />
            </Canvas>
        </div>
    );
};

export default ThreeDViewer;
