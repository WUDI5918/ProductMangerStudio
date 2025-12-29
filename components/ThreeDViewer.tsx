import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Stage, useGLTF, Html } from '@react-three/drei';

interface ThreeDViewerProps {
    url: string;
}

const Model: React.FC<{ url: string }> = ({ url }) => {
    // This hook caches results. 
    // Note: Data URLs work with useGLTF.
    // Ideally, we handle errors if not GLTF.
    try {
        const { scene } = useGLTF(url);
        return <primitive object={scene} />;
    } catch (e) {
        return <Html center><div className="text-red-500">无法加载模型 (仅支持 gltf/glb)</div></Html>;
    }
};

const ThreeDViewer: React.FC<ThreeDViewerProps> = ({ url }) => {
    return (
        <div className="w-full h-full bg-gray-900 rounded-lg overflow-hidden">
            <Canvas shadows dpr={[1, 2]} camera={{ fov: 50 }}>
                <Suspense fallback={<Html center><div className="text-white">加载中...</div></Html>}>
                    <Stage environment="city" intensity={0.6}>
                        <Model url={url} />
                    </Stage>
                </Suspense>
                <OrbitControls autoRotate />
            </Canvas>
        </div>
    );
};

export default ThreeDViewer;
