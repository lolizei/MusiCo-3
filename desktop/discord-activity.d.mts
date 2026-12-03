import type {Activity} from '../src/discord/types';
export const ACTIVITIES:Readonly<Record<Activity,string>>;
export function selectActivity(state?:{recording?:boolean;playing?:boolean;duo?:boolean;panel?:string|null;writing?:boolean}):Activity;
