import type {Preferences} from '../types/match';
const key='faninstinct-preferences-v1';
export function readPreferences():Preferences|null{try{const p=JSON.parse(localStorage.getItem(key)??'null');if(p&&['beginner','casual','expert'].includes(p.level)&&['India','South Africa','Neutral'].includes(p.team))return p;}catch{}return null;}
export function savePreferences(p:Preferences){try{localStorage.setItem(key,JSON.stringify(p));}catch{}}
