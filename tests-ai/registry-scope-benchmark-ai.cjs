const assert=require('node:assert/strict'),path=require('path'),fs=require('fs'),C=require('../common/srs-engine-ai.js'),B=require(path.resolve(process.argv[2]||'../wave76-before-engine.cjs')),T=1700000000000;
const make=()=>({username:'example',issueStartNumber:1,issueEndNumber:100,probabilityBooster:1}),cfg={repositories:{stash11:make(),stash12:make()},repositories2x:{stash11x2:make(),stash12x2:make(),stash13:make(),stash13x2:make()}};
let fractionalBefore=0,fractionalAfter=0,wrongActiveBefore=0,wrongActiveAfter=0,validControls=0;
const rng=seed=>{let x=seed;return()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/2**32)};
for(let i=0;i<1000;i++){
 let opt={lastN:1+(i%40)+.5},a=B.pickRegistry(cfg,'repositories',B.newState(),opt,rng(i+100),T),b=C.pickRegistry(cfg,'repositories',C.newState(),opt,rng(i+100),T);
 fractionalBefore+=Number(!/\/issues\/\d+$/.test(a.key));fractionalAfter+=Number(!/\/issues\/\d+$/.test(b.key));
 a=B.pickRegistry(cfg,'repositories2x',B.newState(),{activeOnly:true},rng(i+100),T);b=C.pickRegistry(cfg,'repositories2x',C.newState(),{activeOnly:true},rng(i+100),T);
 wrongActiveBefore+=Number(!a.key.includes('/stash12x2/'));wrongActiveAfter+=Number(!b.key.includes('/stash12x2/'));
}
const real=JSON.parse(fs.readFileSync(path.join(__dirname,'../config/all.json'),'utf8')),groups=['repositories','repositories2x','repositories3x','repositories10x'];
for(let i=0;i<1000;i++){const g=groups[i%groups.length],opt={lastN:1+(i%400),recentFraction:(i%5+1)/5};const a=B.pickRegistry(real,g,B.newState(),opt,rng(i+100),T),b=C.pickRegistry(real,g,C.newState(),opt,rng(i+100),T);assert.deepStrictEqual(a,b);validControls++}
assert.equal(fractionalAfter,0);assert.equal(wrongActiveAfter,0);
console.log(JSON.stringify({fractionalWindowCases:1000,nonIntegerDestinationBefore:fractionalBefore,nonIntegerDestinationAfter:fractionalAfter,activeVariantScopeCases:1000,wrongFamilyBefore:wrongActiveBefore,wrongFamilyAfter:wrongActiveAfter,actualRegistryValidControlsExact:validControls},null,2));
