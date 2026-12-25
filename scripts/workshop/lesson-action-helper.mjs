// Existing mechanic tests can still test the original action and resume as
// before after deliberately reading the preceding presentation-only pages.
export async function reachLessonAction(page,card){
 await page.waitForFunction(sel=>{const node=document.querySelector(sel);return node&&!node.hidden&&node.dataset.lessonReady==='true';},{timeout:6500},card);
 let pages=0;while(await page.$eval(card,c=>['1','2'].includes(c.dataset.lessonPage))){
  await page.click(card+' .lina-lesson-next');pages++;
 }
 return pages;
}
