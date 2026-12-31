import { Canvas } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { HalfFloatType } from 'three';
import { BodyLabels } from '../components/BodyLabels';
import { Hud } from '../components/Hud';
import { usePassport } from '../components/usePassport';
import { useCameraInput } from '../components/useCameraInput';
import { loadEphemeris } from '../engines/astronomy/ephemeris';
import { loadSolarActivity } from '../engines/astronomy/solarActivity';
import { SolarScene } from '../engines/rendering/SolarScene';
import { simulation, startSimulation } from '../engines/universe/simulation';
import { useUiStore } from '../stores/uiStore';

const isWebGl2Supported = (() => {
  const context = document.createElement('canvas').getContext('webgl2');
  // Release the probe context; browsers limit how many can exist.
  context?.getExtension('WEBGL_lose_context')?.loseContext();
  return context !== null;
})();

function Universe() {
  const surface = useRef<HTMLDivElement>(null);
  const screen = useUiStore((s) => s.screen);
  const pixelRatio = useUiStore((s) => s.quality.pixelRatio);
  const contextLost = useUiStore((s) => s.contextLost);
  const setContextLost = useUiStore((s) => s.setContextLost);
  useCameraInput(surface);
  usePassport();

  useEffect(() => {
    const openHash = () => {
      if (window.location.hash.length > 1) useUiStore.getState().openLink(window.location.hash);
    };
    openHash();
    window.addEventListener('hashchange', openHash);
    return () => window.removeEventListener('hashchange', openHash);
  }, []);

  return (
    <main>
      <div className="viewport" ref={surface}>
        <Canvas
          dpr={[1, pixelRatio]}
          // Logarithmic depth covers a few metres to billions of km in one buffer.
          // Half-float output keeps light brighter than the display until tone mapping.
          gl={{
            antialias: true,
            alpha: false,
            logarithmicDepthBuffer: true,
            outputBufferType: HalfFloatType,
          }}
          camera={{ fov: 45, near: 1e-3, far: 1e11 }}
          onCreated={({ gl }) => {
            // SolarScene resets the counters once per frame, not once per pass.
            gl.info.autoReset = false;
            gl.domElement.addEventListener('webglcontextlost', () => setContextLost(true));
            gl.domElement.addEventListener('webglcontextrestored', () => setContextLost(false));
          }}
        >
          <SolarScene />
        </Canvas>
      </div>
      {screen === 'explore' && <BodyLabels />}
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
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    let cancelled = false;
    loadEphemeris(import.meta.env.BASE_URL).then(
      (ephemeris) => {
        if (cancelled) return;
        startSimulation(ephemeris, Date.now());
        setStatus('ready');
        const { setSolarStatus } = useUiStore.getState();
        loadSolarActivity(import.meta.env.BASE_URL).then(
          (activity) => {
            simulation.solar = activity;
            setSolarStatus('ready');
          },
          (error: unknown) => {
            console.error(error);
            setSolarStatus('failed');
          },
        );
      },
      (error: unknown) => {
        if (cancelled) return;
        console.error(error);
        setStatus('failed');
      },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  if (!isWebGl2Supported) {
    return (
      <p className="notice" role="alert">
        INFINITY needs WebGL 2. Update your browser or turn on hardware acceleration, then reload.
      </p>
    );
  }
  if (status === 'failed') {
    return (
      <div className="notice" role="alert">
        <p>The planet positions could not be loaded. Check your connection and try again.</p>
        <button type="button" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
  if (status === 'loading') return <p className="loading" role="status">Getting the planets ready</p>;
  return <Universe />;
}
