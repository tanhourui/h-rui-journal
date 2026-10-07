import test from 'node:test';
import assert from 'node:assert/strict';
import {setupChapterNavigation, swipeDirection, wheelPixels} from '../src/scripts/atlas-chapter-navigation.js';

test('touch intent and wheel units', () => {
  assert.equal(swipeDirection(-70, 10), 1);
  assert.equal(swipeDirection(70, 10), -1);
  assert.equal(swipeDirection(10, 90), 0);
  assert.equal(swipeDirection(40, 0), 0);
  assert.equal(wheelPixels({deltaY:3,deltaMode:1}),48);
});
test('navigation is bounded, syncs controls, gates inertia and suppresses swipe clicks', async () => {
  globalThis.matchMedia = () => ({matches:true});
  const handlers = {}, buttons = [-1,1].map(step => ({dataset:{step},addEventListener(_,fn){this.click=fn;}}));
  const counter = {}, photo = {}, space = {addEventListener(name,fn){handlers[name]=fn;}};
  const panel = {dataset:{era:'japan'},querySelectorAll:()=>buttons,querySelector:s=>s==='[data-chapter-count]'?counter:photo};
  const root = {querySelector:()=>panel,querySelectorAll:s=>s==='[data-era]'?[panel]:s==='[data-step]'?buttons:[space]};
  let index=0;
  const sync=setupChapterNavigation(root,{current:()=>({era:'japan',index,count:3}),select:n=>{index=n;sync();},reduced:()=>true});
  sync();assert.equal(buttons[0].disabled,true);assert.equal(counter.textContent,'01 / 03');
  const wheel=()=>({deltaY:80,deltaX:0,deltaMode:0,preventDefault(){this.prevented=true;}});
  handlers.wheel(wheel()); await new Promise(setImmediate);
  assert.equal(index,1);
  handlers.wheel(wheel()); await new Promise(setImmediate);assert.equal(index,1,'one inertial gesture selects only once');
  buttons[1].click(); await new Promise(setImmediate);assert.equal(index,2);assert.equal(buttons[1].disabled,true);
  buttons[1].click(); await new Promise(setImmediate);assert.equal(index,2,'never wraps');
  handlers.pointerdown({pointerType:'touch',isPrimary:true,pointerId:1,clientX:100,clientY:100});
  handlers.pointerup({pointerId:1,clientX:180,clientY:105});await new Promise(setImmediate);assert.equal(index,1);
  let prevented=false;handlers.click({preventDefault(){prevented=true;},stopPropagation(){}});assert.equal(prevented,true);
  handlers.pointerdown({pointerType:'touch',isPrimary:true,pointerId:2,clientX:100,clientY:100});
  handlers.pointercancel();handlers.pointerup({pointerId:2,clientX:0,clientY:100});await new Promise(setImmediate);assert.equal(index,1);
  delete globalThis.matchMedia;
});
