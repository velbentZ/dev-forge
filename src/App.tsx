import { useMemo } from 'react';
import { AppShell } from './core';
import { createAppRegistry } from './modules';
import { AiHelperDrawer } from './modules/ai-helper';

export default function App() {
  const registry = useMemo(() => createAppRegistry(), []);
  return (
    <AppShell
      registry={registry}
      renderRightDrawer={(props) => <AiHelperDrawer {...props} />}
    />
  );
}
