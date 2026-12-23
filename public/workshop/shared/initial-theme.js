// Classic head script shared by legacy workshop views. Its immutable query is
// only a boot hint for a same-origin iframe; the live portal owns current theme.
(function(){
  const key='ff14-raid-portal-theme',localKey=document.currentScript.dataset.localKey,root=document.documentElement;
  const valid=t=>t==='light'||t==='dark',apply=t=>{if(valid(t))root.dataset.theme=t;};
  let parentRoot=null;
  try{if(parent!==window)parentRoot=parent.document.documentElement;}catch{}
  const syncParent=()=>{const t=parentRoot?.dataset.theme;if(valid(t)){apply(t);return true;}return false;};
  let query=null,stored=null;
  try{query=new URLSearchParams(location.search).get('theme');}catch{}
  try{stored=localStorage.getItem(key)||localStorage.getItem(localKey);}catch{}
  if(!syncParent())apply(parentRoot?(valid(stored)?stored:query):(valid(query)?query:stored));
  window.addEventListener('storage',e=>{if(e.key===key&&!syncParent())apply(e.newValue);});
  let observer=null;
  if(parentRoot){
    observer=new MutationObserver(syncParent);
    observer.observe(parentRoot,{attributes:true,attributeFilter:['data-theme']});
    window.addEventListener('pageshow',()=>{syncParent();observer.observe(parentRoot,{attributes:true,attributeFilter:['data-theme']});});
  }
  window.addEventListener('pagehide',()=>observer?.disconnect());
})();
