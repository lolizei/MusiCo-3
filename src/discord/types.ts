export type Activity='exploring'|'writing'|'playing'|'piano'|'math'|'duo'|'recording';
export interface PresenceStatus {enabled:boolean;status:'Disabled'|'Waiting for Discord'|'Connected'|'Unavailable';explanation:string}
