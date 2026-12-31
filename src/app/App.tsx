import { Canvas } from '@react-three/fiber';
import { useRef } from 'react';
import { BodyLabels } from '../components/BodyLabels';
import { Hud } from '../components/Hud';
import { useCameraInput } from '../components/useCameraInput';
import { SolarScene } from '../engines/rendering/SolarScene';
import { useUiStore } from '../stores/uiStore';

const isWebGl2Supported = (() => {
  const context = document.createElement('canvas').getContext('webgl2');
  // Release the probe context; browsers limit how many can exist.
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
})();

function Universe() {
  const surface = useRef<HTMLDivElement>(null);
  const contextLost = useUiStore((s) => s.contextLost);
  const setContextLost = useUiStore((s) => s.setContextLost);
  useCameraInput(surface);

  return (
    <main>
      <div className="viewport" ref={surface}>
        <Canvas
          dpr={[1, 2]}
          // Logarithmic depth covers a few km to billions of km in one buffer.
          gl={{ antialias: true, alpha: false, logarithmicDepthBuffer: true }}
          camera={{ fov: 45, near: 1, far: 2e10 }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', () => setContextLost(true));
            gl.domElement.addEventListener('webglcontextrestored', () => setContextLost(false));
          }}
        >
          <SolarScene />
        </Canvas>
      </div>
      <BodyLabels />
      <Hud />
      {contextLost && (
        <p className="notice" role="alert">
          The graphics device was reset. Waiting for the browser to restore it. If nothing changes,
          reload the page.
        </p>
      )}
    </main>
  );
}

export function App() {
  if (!isWebGl2Supported) {
    return (
      <p className="notice" role="alert">
        INFINITY needs WebGL 2. Update your browser or turn on hardware acceleration, then reload.
      </p>
    );
  }
  return <Universe />;
}
