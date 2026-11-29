import { requireOptionalNativeModule } from 'expo';
import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import type { VeinProps } from './home-vein-gl';

// The Your mix banner's moving veins (home-vein-gl.tsx), where the phone can draw them: Expo Go has the GL module, the
// APK built before the banner (1.0.1) does not, and there the banner keeps its gradient. The GL code is imported only
// once the module is known to be there, since importing it without the module would stop the app.
const HAS_GL = requireOptionalNativeModule('ExpoGL') != null;
const Veins = lazy(() => import('./home-vein-gl'));

/** A drawing that fails (a GL context refused, a shader that does not compile) leaves the gradient, never a broken home. */
class KeepGradient extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function HomeVeinCanvas(props: VeinProps) {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, []);
  if (!HAS_GL || !active) return null;
  return (
    <KeepGradient>
      <Suspense fallback={null}>
        <Veins {...props} />
      </Suspense>
    </KeepGradient>
  );
}
