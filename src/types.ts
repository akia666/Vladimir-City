export type Point=[number,number]
export type Building={id?:string,p:Point[],holes?:Point[][],h:number,estimated:boolean,roof?:string,name?:string,type?:string}
export type Road={p:Point[],w:number,type:string,name?:string,oneway?:boolean}
export type Area={p:Point[],holes?:Point[][],type:string}
export type Chunk={buildings:Building[],roads:Road[],areas:Area[],trees:Point[],signals?:Point[]}
export type Place={name:string,x:number,z:number}
export type City={boundary:{p:Point[]}[],chunks:string[],streets:Place[],lines:number[][]}


