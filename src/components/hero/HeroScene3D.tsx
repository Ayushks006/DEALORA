import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Float, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';

function hasWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function SpatialComposition({ reducedMotion }: { reducedMotion: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    if (!reducedMotion) {
      const targetRotY = state.pointer.x * 0.22;
      const targetRotX = -state.pointer.y * 0.12;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY - 0.28,
        Math.min(1, delta * 3.2)
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetRotX + 0.08,
        Math.min(1, delta * 3.2)
      );
    }
    if (ringRef.current && !reducedMotion) {
      ringRef.current.rotation.z += delta * 0.25;
    }
  });

  const floatSpeed = reducedMotion ? 0 : 1.4;
  const floatIntensity = reducedMotion ? 0 : 0.28;

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight
        position={[5, 8, 6]}
        intensity={1.35}
        color="#FFFDF9"
      />
      <directionalLight
        position={[-5, 3, -4]}
        intensity={0.55}
        color="#E6E0FF"
      />
      <pointLight position={[2.2, 1.5, 2.5]} intensity={0.8} color="#FF793D" />

      <group ref={groupRef} position={[0.1, -0.15, 0]} rotation={[0.08, -0.28, 0]}>
        {/* Architectural Base Plinth */}
        <RoundedBox
          args={[3.3, 0.22, 2.5]}
          radius={0.08}
          smoothness={4}
          position={[0, -1.25, 0]}
        >
          <meshStandardMaterial color="#EFEFED" roughness={0.65} metalness={0.05} />
        </RoundedBox>

        {/* Primary Product Monolith (Matte Ceramic) */}
        <Float speed={floatSpeed} rotationIntensity={0.08} floatIntensity={floatIntensity}>
          <RoundedBox
            args={[1.25, 1.65, 1.05]}
            radius={0.1}
            smoothness={4}
            position={[-0.35, -0.1, 0.1]}
            rotation={[0, 0.24, 0]}
          >
            <meshStandardMaterial color="#FFFFFF" roughness={0.28} metalness={0.08} />
          </RoundedBox>
        </Float>

        {/* Violet Platform Accent Box (Flipkart/Myntra/Alibaba aggregator core) */}
        <Float
          speed={floatSpeed * 1.15}
          rotationIntensity={0.14}
          floatIntensity={floatIntensity * 1.2}
        >
          <RoundedBox
            args={[0.92, 0.92, 0.92]}
            radius={0.12}
            smoothness={4}
            position={[0.85, 0.28, -0.35]}
            rotation={[0.25, -0.45, 0.15]}
          >
            <meshStandardMaterial color="#6846E8" roughness={0.32} metalness={0.18} />
          </RoundedBox>
        </Float>

        {/* Floating Discount Tag Slab (DEALORA Orange) */}
        <Float
          speed={floatSpeed * 1.3}
          rotationIntensity={0.18}
          floatIntensity={floatIntensity * 1.35}
        >
          <group position={[-1.12, 0.72, 0.55]} rotation={[0.12, 0.35, -0.18]}>
            <RoundedBox args={[0.78, 0.44, 0.1]} radius={0.06} smoothness={4}>
              <meshStandardMaterial color="#FF793D" roughness={0.3} metalness={0.12} />
            </RoundedBox>
            {/* Tag Eyelet */}
            <mesh position={[-0.25, 0.08, 0.06]}>
              <cylinderGeometry args={[0.045, 0.045, 0.04, 24]} />
              <meshStandardMaterial color="#FFFFFF" roughness={0.2} metalness={0.3} />
            </mesh>
          </group>
        </Float>

        {/* Precision Price Ring */}
        <Float speed={floatSpeed * 0.9} floatIntensity={floatIntensity * 0.8}>
          <mesh
            ref={ringRef}
            position={[0.72, -0.58, 0.72]}
            rotation={[Math.PI / 3, 0.4, 0]}
          >
            <torusGeometry args={[0.36, 0.075, 24, 64]} />
            <meshStandardMaterial color="#191919" roughness={0.25} metalness={0.55} />
          </mesh>
        </Float>

        {/* Small Ceramic Accent Sphere */}
        <Float speed={floatSpeed * 1.1} floatIntensity={floatIntensity}>
          <mesh position={[-0.95, -0.78, -0.45]}>
            <sphereGeometry args={[0.22, 32, 32]} />
            <meshStandardMaterial color="#D8D2FA" roughness={0.35} metalness={0.1} />
          </mesh>
        </Float>
      </group>

      <ContactShadows
        position={[0, -1.42, 0]}
        opacity={0.28}
        scale={7.5}
        blur={2.2}
        far={3.5}
        color="#191919"
      />
    </>
  );
}

function WebGLFallback() {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-[#EAEAEA] bg-white p-8">
      <div className="relative flex h-64 w-64 items-center justify-center">
        <div className="absolute h-48 w-48 rotate-6 rounded-2xl border border-[#EAEAEA] bg-[#F7F7F5]" />
        <div className="relative flex h-44 w-36 -rotate-3 flex-col justify-between rounded-2xl bg-[#6846E8] p-5 text-white shadow-xl">
          <span className="inline-block w-fit rounded-md bg-[#FF793D] px-2.5 py-1 text-xs font-bold">
            -60%
          </span>
          <div>
            <p className="font-display text-sm font-semibold opacity-80">Curated</p>
            <p className="font-display text-lg font-bold">3 Platforms</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HeroScene3D() {
  const webglSupported = useMemo(() => hasWebGL(), []);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  if (!webglSupported) {
    return <WebGLFallback />;
  }

  return (
    <SceneErrorBoundary fallback={<WebGLFallback />}>
      <div className="h-full w-full cursor-grab active:cursor-grabbing" aria-hidden="true">
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.35, 5.2], fov: 38 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        >
          <SpatialComposition reducedMotion={reducedMotion} />
        </Canvas>
      </div>
    </SceneErrorBoundary>
  );
}
