export type Point=[number,number]
export type Building={shops?:[number,number,string][],material?:string,colour?:string,roofColour?:string,year?:string,levels?:number,id?:string,p:Point[],holes?:Point[][],h:number,estimated:boolean,roof?:string,name?:string,type?:string}
export type Road={wire?:"both"|"single",bridge?:boolean,steps?:number,profile?:{p:Point[],s:number[]},offset?:number,p:Point[],w:number,type:string,name?:string,oneway?:boolean}
export type Area={p:Point[],holes?:Point[][],type:string}
export type Chunk={walks?:{p:Point[],holes?:Point[][]}[],kerbs?:Point[][],ramps?:Point[],fixtures?:[string,number,number][],buildings:Building[],roads:Road[],areas:Area[],trees:Point[],signals?:Point[]}
export type Place={name:string,x:number,z:number}
export type City={boundary:{p:Point[]}[],chunks:string[],streets:Place[],lines:number[][]}




