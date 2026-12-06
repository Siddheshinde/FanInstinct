import type {Level} from './match.ts';
import type {Fact,ConceptKey} from '../engine/evidence.ts';
export type AnalyzeRequest={action:'explain'|'challenge';cursor:number;level:Level;simpler?:boolean;opinion?:string};
export type ExplainResult={action:'explain';summary:string;why:string;watch:string;evidence:Fact[];concepts:ConceptKey[]};
export type ChallengeResult={action:'challenge';support:Fact[];oppose:Fact[];context:Fact[];assessment:'supported'|'partly_supported'|'not_supported'|'insufficient';reasoning:string;missing:string[];reflection:string};
export type AnalysisResult=ExplainResult|ChallengeResult;
