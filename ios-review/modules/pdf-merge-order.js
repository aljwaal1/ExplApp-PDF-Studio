'use strict';
const ExplAppMergeOrder=(()=>{
 function editOrder(input,i,action){
  const next=input.slice();
  if(!Number.isInteger(i)||i<0||i>=next.length)return next;
  if(action==='remove'){next.splice(i,1);return next;}
  const j=action==='earlier'?i-1:action==='later'?i+1:i;
  if(j>=0&&j<next.length)[next[i],next[j]]=[next[j],next[i]];
  return next;
 }
 return {editOrder};
})();
if(typeof module==='object'&&module.exports)module.exports=ExplAppMergeOrder;
