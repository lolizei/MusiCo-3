import type { Settings } from '../settings/settings';
import { Modal } from '../ui/Modal';
import { PluginManager } from './PluginManager';
import './plugin-manager.css';

/**
 * The Plugin Manager as its own tab (toolbar, palette, `pluginmanager`). Same
 * component as Settings → Plugins; opening it reads state and changes nothing.
 */
export function PluginManagerPanel({ settings, onUpdate, onClose }: { settings: Settings; onUpdate(patch: Partial<Settings>): void; onClose(): void }) {
  return <Modal title="♡ plugin manager" className="plugin-manager-dialog" onClose={onClose}>
    <PluginManager settings={settings} onUpdate={onUpdate} />
  </Modal>;
}
