import test from 'node:test';
import assert from 'node:assert/strict';
import {sanitizeToolbar,sanitizeToolbarMore,toolbarPlacement,TOOLBAR_ITEMS} from '../../src/settings/toolbar';
test('toolbar layout rejects unknown IDs, deduplicates order without inventing action IDs',()=>{
 assert.deepEqual(sanitizeToolbar(['math','math','unknown'],true),['math',...TOOLBAR_ITEMS.filter(x=>x!=='math')]);
 assert.deepEqual(sanitizeToolbar([]),[]);assert.deepEqual(sanitizeToolbar(null),[...TOOLBAR_ITEMS]);
});

test('unchecked actions stay removed unless explicitly placed in More',()=>{
 assert.deepEqual(sanitizeToolbarMore(undefined,['settings']),[]);
 assert.deepEqual(sanitizeToolbarMore(['help','help','unknown','settings'],['settings']),['help']);
 const hidden=toolbarPlacement(['help','settings'],['samples'],'help','hidden');assert.deepEqual(hidden,{toolbarVisible:['settings'],toolbarMore:['samples']});
 const more=toolbarPlacement(['help','settings'],[],'help','more');assert.deepEqual(more,{toolbarVisible:['settings'],toolbarMore:['help']});
 const shown=toolbarPlacement(more.toolbarVisible,more.toolbarMore,'help','toolbar');assert.deepEqual(shown,{toolbarVisible:['settings','help'],toolbarMore:[]});
});

test('every persistent toolbar action has one shared label, purpose and category',async()=>{
 const {TOOLBAR_LABELS,TOOLBAR_GROUPS,TOOLBAR_DETAILS,toolbarButtonLabel}=await import('../../src/settings/toolbar');
 for(const id of TOOLBAR_ITEMS){assert.ok(TOOLBAR_LABELS[id]);assert.ok(TOOLBAR_DETAILS[id]);assert.ok(['Learn','Create','Workspace'].includes(TOOLBAR_GROUPS[id]));assert.match(toolbarButtonLabel(id),/^\[.+\]$/);}
 assert.match(TOOLBAR_DETAILS.piano,/not the live piano/);assert.match(TOOLBAR_DETAILS.settings,/only prints/);
});

test('Plugin Manager appears once for profiles saved before it existed, then follows the saved layout',async()=>{
 const {introduceToolbarItems}=await import('../../src/settings/toolbar');
 const {sanitizeSettings}=await import('../../src/settings/settings');
 const oldOrder=['examples','commands','settings','copy','piano','math','samples','help'];
 assert.deepEqual(introduceToolbarItems(oldOrder,['settings','help']),['settings','help','plugins']);
 assert.deepEqual(introduceToolbarItems([...oldOrder,'plugins'],['settings']),['settings'],'a hidden Plugin Manager stays hidden');
 assert.deepEqual(introduceToolbarItems(undefined,['help']),['help']);
 const migrated=sanitizeSettings({toolbarOrder:oldOrder,toolbarVisible:['settings'],toolbarMore:['help']});
 assert.ok(migrated.toolbarVisible.includes('plugins'));assert.deepEqual(migrated.toolbarMore,['help']);
 assert.ok(sanitizeSettings({}).toolbarVisible.includes('plugins'));
});
