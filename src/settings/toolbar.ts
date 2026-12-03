export const TOOLBAR_ITEMS = ['examples','commands','settings','copy','piano','math','samples','plugins','help'] as const;
/** Actions added after the first toolbar release: shown once to profiles that saved an older order. */
export const INTRODUCED_TOOLBAR_ITEMS: readonly ToolbarItem[] = ['plugins'];
export type ToolbarItem = typeof TOOLBAR_ITEMS[number];
export const TOOLBAR_LABELS: Record<ToolbarItem,string> = {examples:'Examples',commands:'Commands',settings:'Settings',copy:'Copy code',piano:'Piano roll',math:'Sound Math',samples:'Samples',plugins:'Plugin Manager',help:'Help'};
export function sanitizeToolbar(value: unknown, complete = false): ToolbarItem[] {
 if (!Array.isArray(value)) return [...TOOLBAR_ITEMS];
 const valid = [...new Set(value.filter((id): id is ToolbarItem => TOOLBAR_ITEMS.includes(id as ToolbarItem)))];
 return complete ? [...valid,...TOOLBAR_ITEMS.filter(id=>!valid.includes(id))] : valid;
}

/** Missing old data means no implicit More fallback: unchecked actions stay hidden. */
export function sanitizeToolbarMore(value:unknown,visible:readonly ToolbarItem[]):ToolbarItem[] {
 return Array.isArray(value)?sanitizeToolbar(value).filter(id=>!visible.includes(id)):[];
}
/**
 * Profiles saved before an action existed have a complete saved order without
 * it. Show such new actions on the toolbar once; after that the saved order
 * contains them and the person's own placement wins.
 */
export function introduceToolbarItems(savedOrder:unknown,visible:readonly ToolbarItem[]):ToolbarItem[] {
 if (!Array.isArray(savedOrder)) return [...visible];
 return [...visible,...INTRODUCED_TOOLBAR_ITEMS.filter(id=>!savedOrder.includes(id)&&!visible.includes(id))];
}
export function toolbarPlacement(visible:readonly ToolbarItem[],more:readonly ToolbarItem[],id:ToolbarItem,location:'toolbar'|'more'|'hidden') {
 return {
  toolbarVisible:location==='toolbar'?[...visible.filter(x=>x!==id),id]:visible.filter(x=>x!==id),
  toolbarMore:location==='more'?[...more.filter(x=>x!==id),id]:more.filter(x=>x!==id),
 };
}

/** Shared descriptions keep action names consistent without changing saved IDs. */
export const TOOLBAR_GROUPS:Record<ToolbarItem,'Learn'|'Create'|'Workspace'>={examples:'Learn',help:'Learn',piano:'Create',math:'Create',samples:'Create',copy:'Create',plugins:'Workspace',commands:'Workspace',settings:'Workspace'};
export const TOOLBAR_DETAILS:Record<ToolbarItem,string>={
 examples:'Open a complete example; unsaved work is protected',
 help:'Open lessons, snippets and music reference',
 piano:'Piano roll: compose notes and generate editable code; not the live piano display',
 math:'Sound Math: create editable patterns and modulation curves; not an audio visualizer',
 samples:'Manage sample sources and downloads',
 plugins:'Plugin Manager: see installed plugins, what they add and their settings; opening it switches nothing on',copy:'Copy editable project code; this does not export recorded audio',
 commands:'Search commands and actions',settings:'Open preferences; the terminal settings command only prints their status',
};
export function toolbarButtonLabel(id:ToolbarItem):string{return id==='help'?'[? HELP]':`[${TOOLBAR_LABELS[id].toUpperCase()}]`;}
