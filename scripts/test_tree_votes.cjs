// Run with node scripts/test_tree_votes.cjs. Lights must not appear on a chance
// match, and must still appear quickly on a real tree.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let job;
const canvas={width:1080,height:1920};
const env=vm.createContext({Path2D:class{},L:a=>a,performance,setTimeout,
  document:{createElement:()=>({getContext:()=>({drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(4)})})})},
  Worker:class{constructor(){job=this;}postMessage(){}terminate(){}},
  makeScenePin:()=>()=>'locked'});
vm.runInContext(fs.readFileSync('trees.js','utf8'),env);
function play(hits){
  const trees=env.makeTreeScene();trees.reset('auto');let now=1000,seen=0;
  for(const hit of hits){trees.update(canvas,now,false);job.onmessage({data:hit});now+=340;trees.update(canvas,now,false);seen++;if(trees.id)return seen;}
  return 0;
}
const tree=(score,dx=0,k=1)=>({id:1,score,x:.5+dx,y:.7,height:.5*k,roll:0});
assert.equal(play([tree(14)]),1,'a strong match counts at once');
assert.equal(play([tree(8),tree(8),tree(8)]),3,'a weak match counts when it repeats');
assert.equal(play([tree(6),undefined,tree(6)]),0,'chance matches do not add up');
assert.equal(play([tree(7),tree(7,.2),tree(7,-.1),tree(7,.05,1.3)]),0,'matches in different places do not add up');
console.log('PASS tree lights need a strong or repeated match');
