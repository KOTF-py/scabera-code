export type Target={id:string,model:string}
export type Score=Target&{task:string,count:number,wins:number,verified:number}
export function taskKind(text:string):string
export function routeLocal(providers:{local:boolean,id:string,checking?:boolean,models:{id:string,name:string,direct?:boolean}[],runtime?:{state:string,modelId?:string}}[],scores:Score[],text:string,preferred?:Target): (Target & {name:string,task:string,reason:string}) | undefined
