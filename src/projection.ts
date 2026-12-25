export const X=111600*Math.cos(56.13*Math.PI/180), Z=111340
export const project=(lat:number,lon:number)=>({x:(lon-40.398)*X,z:(56.13-lat)*Z})
export const gps=(x:number,z:number)=>[56.13-z/Z,40.398+x/X]

