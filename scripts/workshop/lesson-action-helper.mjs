// Existing mechanic tests can still test the original action and resume as
// before after deliberately reading the preceding presentation-only pages.
export async function reachLessonAction(page,card){
 await page.waitForFunction(sel=>{const node=document.querySelector(sel);return node&&!node.hidden&&node.dataset.lessonReady==='true';},{timeout:6500},card);
 let pages=0;while(await page.$eval(card,c=>c.dataset.lessonKind&&c.dataset.lessonKind!=='action')){
  await page.click(card+' .lina-lesson-next');pages++;
 }
 return pages;
}

// Advance measured presentation steps without ever invoking Continue.
export async function reachLessonKind(page,card,kind){
 let n=0;while(await page.$eval(card,(c,k)=>c.dataset.lessonKind!==k&&c.dataset.lessonKind!=='action'&&!!c.dataset.lessonKind,kind)){
  if(++n>100)throw Error('lesson pagination did not advance');
  await page.click(card+' .lina-lesson-next');
 }
 return page.$eval(card,(c,k)=>c.dataset.lessonKind===k,kind);
}
