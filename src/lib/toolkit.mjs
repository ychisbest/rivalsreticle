// Shared behavior only. Each prototype supplies its own layout, wording and visual design.
export function directory(items, {keys=['title'], id='id'}={}) {
  const entries=new Map(items.map(row=>[row[id],row]));
  if (entries.size!==items.length||items.some(row=>!row[id])) throw Error('Missing or duplicate ID');
  const words=items.map(row=>keys.map(k=>String(row[k]??'')).join(' ').toLowerCase());
  return {
    search(query='',filter=()=>true) {
      const terms=query.trim().toLowerCase().split(/\s+/);
      return items.filter((row,i)=>filter(row)&&terms.every(t=>words[i].includes(t)));
    },
    compare(ids,fields){
      if(ids.some(i=>!entries.has(i)))throw Error('Unknown ID');
      return fields.map(field=>({field,values:ids.map(i=>entries.get(i)[field])}));
    }
  };
}
export function historyState(initial,limit=20){
  let value=structuredClone(initial);
  const past=[];
  return {
    read:()=>structuredClone(value),
    change(next){past.push(value); if(past.length>limit)past.shift();value=structuredClone(next)},
    undo(){if(!past.length)return false;value=past.pop();return true}
  };
}
export async function copyText(text, clipboard=globalThis.navigator?.clipboard){
  if(!text?.trim())return {ok:false,error:'empty'};
  try {await clipboard.writeText(text);return {ok:true}}
  catch {return {ok:false,error:'manual',text}}
}
