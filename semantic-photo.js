(function(root){
 'use strict';
 const modelSHA='43d7519c3706c5453f1e616923f34f5b7ecba2f97eb2111d7d0bac73b276f333',recipe='dinov2-small-int8-224-bilinear-v1',hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/u.test(x);
 function descriptor(x,sha){if(x?.recipe!==recipe||x.modelSHA!==modelSHA||!hex(x.assetSHA)||x.assetSHA!==sha||!Array.isArray(x.vector)||x.vector.length!==384||x.vector.some(v=>!Number.isFinite(v)||Math.abs(v)>1)||Math.abs(Math.hypot(...x.vector)-1)>.002)throw Error('圖片向量來源不符');return {recipe,modelSHA,assetSHA:sha,vector:x.vector.slice()};}
 function cosine(a,b){return Math.max(-1,Math.min(1,a.vector.reduce((s,v,i)=>s+v*b.vector[i],0)));}
 function candidates(bundle,queries){if(!Array.isArray(queries)||queries.length!==2||queries[0].assetSHA===queries[1].assetSHA)throw Error('圖片關聯需兩張原圖');const q=queries.map(x=>descriptor(x,x.assetSHA));return (bundle?.records||[]).flatMap(r=>{const items=[r.before,r.after].filter(a=>a.semantic).map(a=>descriptor(a.semantic,a.assetSHA));if(!items.length)return [];const before=Math.max(...items.map(d=>cosine(q[0],d))),after=Math.max(...items.map(d=>cosine(q[1],d)));return [{sourceId:r.sourceId,sourceSHA:r.sourceSHA,page:r.page,step:r.step,beforeFigure:r.before.figure,afterFigure:r.after.figure,beforeScore:before,afterScore:after,score:Math.min(before,after),candidateOnly:true}];}).sort((a,b)=>b.score-a.score).slice(0,3);}
 const api={modelSHA,recipe,descriptor,cosine,candidates};if(typeof module==='object'&&module.exports)module.exports=api;else root.SopSemanticPhoto=api;
})(globalThis);
