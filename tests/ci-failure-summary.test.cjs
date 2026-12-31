const test=require('node:test'),assert=require('node:assert/strict'),{summarize}=require('../scripts/ci-failure-summary.cjs');
test('failure after many successful cases reports specific case and actual/expected, not stale early success',()=>{
 const msg=summarize(Array.from({length:200},(_,i)=>'ok case '+i).join('\n')+'\nFAIL source guide control\nAssertionError: missing target\nactual: false\nexpected: true\npassword=secret-value');
 assert.match(msg,/FAIL source guide control/);assert.match(msg,/actual: false/);assert.match(msg,/expected: true/);assert.doesNotMatch(msg,/ok case 0\b|secret-value/);
});
test('unknown failure reports last observed stage without inventing a cause',()=>{const msg=summarize('starting build\nartifact staged\nprocess terminated');assert.match(msg,/No explicit failure marker/);assert.match(msg,/process terminated/);});
