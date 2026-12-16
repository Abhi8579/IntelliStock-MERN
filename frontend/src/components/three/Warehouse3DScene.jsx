import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, OrbitControls, RoundedBox } from '@react-three/drei';
import { Boxes, Layers, ShieldCheck, TrendingUp } from 'lucide-react';

function WarehouseRack({ position }) {
  return (
    <group position={position}>
      {/* Vertical posts */}
      {[
        [-0.7, 0, -0.35],
        [0.7, 0, -0.35],
        [-0.7, 0, 0.35],
        [0.7, 0, 0.35],
      ].map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <boxGeometry args={[0.07, 2.2, 0.07]} />
          <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      {/* Shelves */}
      {[-0.8, -0.1, 0.6].map((y, idx) => (
        <mesh key={idx} position={[0, y, 0]}>
          <boxGeometry args={[1.5, 0.06, 0.8]} />
          <meshStandardMaterial color="#475569" metalness={0.4} roughness={0.5} />
        </mesh>
      ))}
      {/* Cargo Boxes */}
      <RoundedBox args={[0.48, 0.42, 0.48]} radius={0.04} position={[-0.35, -0.55, 0]}>
        <meshStandardMaterial color="#6366f1" roughness={0.35} />
      </RoundedBox>
      <RoundedBox args={[0.48, 0.42, 0.48]} radius={0.04} position={[0.32, -0.55, 0]}>
        <meshStandardMaterial color="#8b5cf6" roughness={0.35} />
      </RoundedBox>
      <RoundedBox args={[0.46, 0.38, 0.46]} radius={0.04} position={[-0.32, 0.14, 0]}>
        <meshStandardMaterial color="#3b82f6" roughness={0.35} />
      </RoundedBox>
      <RoundedBox args={[0.46, 0.38, 0.46]} radius={0.04} position={[0.32, 0.14, 0]}>
        <meshStandardMaterial color="#10b981" roughness={0.35} />
      </RoundedBox>
      <RoundedBox args={[0.55, 0.4, 0.5]} radius={0.04} position={[0, 0.85, 0]}>
        <meshStandardMaterial color="#a855f7" roughness={0.3} />
      </RoundedBox>
    </group>
  );
}

function AnimatedWarehouseCluster({ mouseOffset }) {
  const groupRef = useRef();
  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    groupRef.current.rotation.y = Math.sin(t * 0.25) * 0.18 + mouseOffset.x * 0.25;
    groupRef.current.rotation.x = 0.12 + mouseOffset.y * 0.1;
  });

  return (
    <group ref={groupRef}>
      <Float speed={1.5} rotationIntensity={0.08} floatIntensity={0.25}>
        <WarehouseRack position={[-1.4, 0, -0.4]} />
        <WarehouseRack position={[0.3, 0, 0.4]} />
        <WarehouseRack position={[1.9, 0, -0.3]} />
        {/* Floating Pallet Base */}
        <mesh position={[0.25, -1.2, 0]}>
          <boxGeometry args={[5.4, 0.14, 2.8]} />
          <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
        </mesh>
      </Float>
    </group>
  );
}

export const Warehouse3DScene = ({ mouseOffset = { x: 0, y: 0 }, reducedMotion = false }) => {
  const [webglOk, setWebglOk] = useState(true);

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) setWebglOk(false);
    } catch {
      setWebglOk(false);
    }
  }, []);

  if (!webglOk || reducedMotion) {
    return (
      <div className="w-full h-[380px] rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 border border-indigo-500/30 p-8 flex flex-col justify-between text-white shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-500/20 border border-indigo-400/30 text-indigo-200">
            Smart Warehouse Topology
          </span>
          <Boxes className="w-6 h-6 text-purple-300" />
        </div>
        <div className="grid grid-cols-3 gap-4 my-6">
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
            <Layers className="w-6 h-6 text-indigo-400 mb-2" />
            <p className="text-xs text-slate-300">Multi-Warehouse</p>
            <p className="font-display font-bold text-lg">Atomic Sync</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
            <ShieldCheck className="w-6 h-6 text-emerald-400 mb-2" />
            <p className="text-xs text-slate-300">Role Portals</p>
            <p className="font-display font-bold text-lg">3-Tier RBAC</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
            <TrendingUp className="w-6 h-6 text-purple-400 mb-2" />
            <p className="text-xs text-slate-300">Live Valuation</p>
            <p className="font-display font-bold text-lg">Weighted Avg</p>
          </div>
        </div>
        <p className="text-xs text-slate-400">Real-time inventory tracking, batch expiry alerts, and workforce orchestration.</p>
      </div>
    );
  }

  return (
    <div className="w-full h-[380px] sm:h-[420px] rounded-3xl bg-gradient-to-br from-slate-950 via-[#0d1430] to-indigo-950 border border-indigo-500/25 shadow-2xl overflow-hidden relative">
      <div className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full text-xs font-medium bg-white/10 backdrop-blur-md text-indigo-200 border border-white/15">
        Interactive 3D Warehouse View — Drag to Orbit
      </div>
      <Suspense fallback={<div className="w-full h-full flex items-center justify-center text-slate-400 text-sm">Loading 3D Warehouse...</div>}>
        <Canvas camera={{ position: [0, 1.4, 5.4], fov: 45 }}>
          <ambientLight intensity={0.7} />
          <directionalLight position={[5, 8, 5]} intensity={1.3} color="#ffffff" />
          <pointLight position={[-4, 2, 3]} intensity={1.2} color="#8b5cf6" />
          <pointLight position={[4, 2, 2]} intensity={0.9} color="#3b82f6" />
          <AnimatedWarehouseCluster mouseOffset={mouseOffset} />
          <OrbitControls enableZoom={false} enablePan={false} maxPolarAngle={Math.PI / 2} minPolarAngle={Math.PI / 4} />
        </Canvas>
      </Suspense>
    </div>
  );
};
