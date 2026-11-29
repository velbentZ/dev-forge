import { useMemo } from 'react';
import { AppShell } from './core';
import { createAppRegistry } from './modules';

export default function App() {
  const registry = useMemo(() => createAppRegistry(), []);
  return <AppShell registry={registry} />;
}
