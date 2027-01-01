// Shared source-semantic browser assertion: a verified control may use a
// local red label or a numbered, complete red callout when all local space
// is protected. An unsafe, hidden, badge-only label is not acceptance.
const assert=require('node:assert/strict'),C=require('../core.js');
function assertNamedSourceAnnotations(doc){
 for(const s of doc.steps){if(!s.marks?.length)continue;const numbers=C.markNumbers(s.marks),group=C.teachingCallouts(s,numbers),protectedRects=(doc.batchReview||[]).flatMap(q=>q.beforeId===s.id?q.stateEvidence?.before?.protectedRegions||[]:q.afterId===s.id?q.stateEvidence?.after?.protectedRegions||[]:[]);
  for(const [i,m] of s.marks.entries()){const n=C.namedTeachingAnnotation(s,m,i,numbers,group);assert.ok(n,'Missing complete named red annotation for '+m.text);assert.ok(m.observed?.source==='source-scoped-ui-state'||m.observed?.source==='source-scoped-ui-function','Source identity missing '+m.text);
   if(n.callout){assert.equal(n.callout.text,C.annotationLabelText(s.marks,i,numbers));if(n.callout.connected)assert.ok(n.callout.a&&n.callout.b&&n.callout.c);continue;}
   assert.ok(n.geometry.label.safe,'Local label is not source-safe '+m.text);assert.ok(!protectedRects.some(r=>C.overlaps(r,n.geometry.label)),'Named label covers protected source '+m.text);assert.ok(!s.marks.some(q=>C.shapeVisible(q)&&C.overlaps(q.rect,n.geometry.label)),'Named label covers control '+m.text);
  }
 }
}
module.exports={assertNamedSourceAnnotations};
