// Stable portal asset key; fixed public branding only, never renderer/user text.
export const PRESENCE_ASSETS = Object.freeze({large_image:'musico_logo-1024',large_text:'MusiCo:3 · Code for Music'});
export const ACTIVITIES = Object.freeze({exploring:'Exploring MusiCo',writing:'Writing a pattern',playing:'Playing music',piano:'Composing in Piano Roll',math:'Exploring Sound Math',duo:'Editing together in Duo',recording:'Recording a take'});
export function selectActivity({recording=false,playing=false,duo=false,panel=null,writing=false}={}) {
  return recording?'recording':playing?'playing':duo?'duo':panel==='piano'?'piano':panel==='soundMath'?'math':writing?'writing':'exploring';
}
