export type Level = 'beginner' | 'casual' | 'expert';
export type Preferences = {level: Level; team: 'India'|'South Africa'|'Neutral'};
export type Wicket = {player_out:string; kind:string; fielders?:{name:string}[]};
export type Delivery = {id:string; over:number; batter:string; bowler:string; nonStriker:string; runs:{batter:number; extras:number; total:number; non_boundary?:boolean}; extras?:Record<string,number|undefined>; wickets?:Wicket[]};
export type Match = {id:string; title:string; date:string; venue:string; batting:string; defending:string; firstInnings:{runs:number;wickets:number;balls:number}; target:number; totalBalls:number; ballsPerOver:number; start:{runs:number;wickets:number;balls:number}; deliveries:Delivery[]; source:{url:string; snapshotUrl:string; description:string; granularity:string};};
export type State = {runs:number; wickets:number; balls:number; ballsRemaining:number; runsNeeded:number; requiredRate:number|null; currentRate:number|null; finished:boolean; result:string|null};
export type Moment = {id:string; cursor:number; kind:'wicket'|'boundary'|'extra'|'over'|'finish'; title:string; detail:string; before:State; after:State; event:Delivery};
