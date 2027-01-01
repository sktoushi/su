/* Numeric configuration expressions only. No source text is executable. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SRSArithmetic=api})(globalThis,function(){
'use strict';const MAX_CHARS=1024,MAX_STEPS=512,MAX_DEPTH=32,MAX_MAGNITUDE=1e15;
function evaluate(expression,variables={}){
 let steps=0;const active=new Set();
 function checked(n){if(!Number.isFinite(n)||Math.abs(n)>MAX_MAGNITUDE)throw Error('Arithmetic value out of bounds');return n}
 function parse(raw,level){
  if(level>MAX_DEPTH||typeof raw!=='string'||raw.length>MAX_CHARS)throw Error('Expression limit');
  let i=0;
  function advance(){if(++steps>MAX_STEPS)throw Error('Expression step limit')}
  function ws(){while(i<raw.length&&/\s/.test(raw[i]))i++}
  function eat(tok){ws();if(raw.startsWith(tok,i)){i+=tok.length;advance();return true}return false}
  function variable(name){if(!Object.prototype.hasOwnProperty.call(variables,name)||active.has(name)||['__proto__','constructor','prototype'].includes(name))throw Error('Unknown or cyclic variable');const v=variables[name];if(typeof v==='number')return checked(v);if(typeof v!=='string')throw Error('Non-numeric variable');active.add(name);try{return parse(v,level+1)}finally{active.delete(name)}}
  function primary(depth){if(depth+level>MAX_DEPTH)throw Error('Expression nesting limit');ws();if(eat('(')){const v=sum(depth+1);if(!eat(')'))throw Error('Missing closing parenthesis');return v}
   const rest=raw.slice(i),num=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest);if(num){i+=num[0].length;advance();return checked(Number(num[0]))}
   const placeholder=/^\{([A-Za-z0-9_$-]{1,120})\}/.exec(rest);if(placeholder){i+=placeholder[0].length;advance();return variable(placeholder[1])}
   const ident=/^[A-Za-z_$][A-Za-z0-9_$]*/.exec(rest);if(ident){i+=ident[0].length;advance();return variable(ident[0])}throw Error('Unsupported token')
  }
  function unary(depth){if(depth+level>MAX_DEPTH)throw Error('Expression nesting limit');if(eat('+'))return unary(depth+1);if(eat('-'))return checked(-unary(depth+1));return power(depth)}
  function power(depth){let v=primary(depth);if(eat('**')){const e=unary(depth+1);if(Math.abs(e)>128)throw Error('Exponent out of bounds');v=checked(v**e)}return v}
  function product(depth){let v=unary(depth);for(;;){ws();if(raw.startsWith('**',i))throw Error('Unexpected exponent');if(eat('*'))v=checked(v*unary(depth));else if(eat('/'))v=checked(v/unary(depth));else if(eat('%'))v=checked(v%unary(depth));else break}return v}
  function sum(depth){let v=product(depth);for(;;){if(eat('+'))v=checked(v+product(depth));else if(eat('-'))v=checked(v-product(depth));else break}return v}
  const result=sum(0);ws();if(i!==raw.length)throw Error('Unexpected trailing token');return checked(result)
 }
 try{return typeof expression==='number'?checked(expression):parse(String(expression??''),0)}catch{return NaN}
}
function substituteNumeric(value,variables={}){const str=String(value??'');if(!/^[0-9+\-*/ ().]+$/.test(str))return str;const n=evaluate(str,variables);return Number.isFinite(n)?String(n):str}
return {evaluate,substituteNumeric};
});
