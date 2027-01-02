"""Derive only exact existing source-body scope corrections from current visual defect owners.
Inputs are current native slide/source map and retained verified source metadata, not a PDF parser.
Output contains hashes/geometries only, no source prose or new operation/figure authority.
"""
import argparse, collections, hashlib, json, math, re
from pathlib import Path
P=argparse.ArgumentParser()
for k in ('source-map','translator-pack','existing-registry','output','audit'):P.add_argument('--'+k,type=Path,required=True)
a=P.parse_args()
J=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
H=lambda x:hashlib.sha256(x.encode()).hexdigest()
load=lambda p:json.loads(p.read_bytes())
packs={r['rawSHA']:r for r in load(a.translator_pack)}
old=load(a.existing_registry);scopes=list(old['scopes']);seen={(s['edition'],s['page'],s['ownerSourceSHA']) for s in scopes};audit=[]
reasonScope=re.compile(r'crop|clipp|marker.only|marker only|box only|only first|only .*outlined|first line|preceding|previous.*(?:fig|caption|step)|prior.*(?:fig|caption|heading|step)|next.*heading|earlier.*fig|foreign|裁切|裁掉|截短|截斷|截圖只|只框|僅框|紅框僅|紅框只|巨大模糊|只剩.*(?:Step|原文)|極小窄片|鄰圖窄邊|前.*圖說|舊圖說|下一章|錯接|錯附|混入|原文.*(?:殘字|未入框)|錯掛',re.I)
markerOnly=re.compile(r'^\s*Step\s+\d+(?:[a-z])?\s*[:：]?\s*$',re.I)
caption=re.compile(r'^\s*(?:Fig(?:ure)?\.?\s*\d|Photo\s*\d)',re.I)
heading=re.compile(r'^\s*[A-Z][A-Z /®&\-0-9]{2,}\s*[:：]?\s*$')
note=re.compile(r'^\s*(?:note|warning|caution|important|attention)\b',re.I)
footer=re.compile(r'\b(?:registered trademark|is a trademark|for reference only)\b|\.(?:docx?|pdf)\s*$',re.I)
dangling=re.compile(r'[,;:\-–]\s*$|\b(?:and|or|for|to|with|of|the|a|an|in|on|by|sure|that)\s*$',re.I)
def rect(u,v):
 m=v.get('transform');w,h=v.get('width'),v.get('height')
 if not m or len(m)!=6 or not w or not h:return None
 pts=[]
 for b in u.get('boxes',[]):
  if b.get('noOverlay'):return None
  x,y,bw,bh=[b[k] for k in ('x','y','w','h')]
  if not all(math.isfinite(q) for q in (x,y,bw,bh)) or bw<=0 or bh<=0:return None
  for c,d in ((x,y),(x+bw,y),(x,y+bh),(x+bw,y+bh)):pts.append(((m[0]*c+m[2]*d+m[4])/w,(m[1]*c+m[3]*d+m[5])/h))
 if not pts:return None
 l,t=min(q[0] for q in pts),min(q[1] for q in pts);r,b=max(q[0] for q in pts),max(q[1] for q in pts)
 return [l,t,r-l,b-t] if 0<=l<r<=1 and 0<=t<b<=1 else None
def union(rs):
 l=min(r[0] for r in rs);t=min(r[1] for r in rs);rr=max(r[0]+r[2] for r in rs);bb=max(r[1]+r[3] for r in rs);return[l,t,rr-l,bb-t]
def overlap(a,b):return max(a[0],b[0])<min(a[0]+a[2],b[0]+b[2]) and max(a[1],b[1])<min(a[1]+a[3],b[1]+b[3])
def contains(a,b):return a[0]<=b[0] and a[1]<=b[1] and a[0]+a[2]>=b[0]+b[2] and a[1]+a[3]>=b[1]+b[3]
def figs(s):
 out=set()
 for m in re.finditer(r'\bfig(?:ure)?s?\.?\s*(\d+[a-z]?(?:(?:\s*(?:,|&|and|/|–|-)\s*)\d+[a-z]?)*)',s,re.I):
  out.update(x.lower() for x in re.findall(r'\d+[a-z]?',m.group(1),re.I))
 return out
def process(f):
 if not f.get('known'):return 'no-unique-current-owner',None
 if not reasonScope.search(f['reason']):return 'independent-visual-issue',None
 k=f['known'];g=k['group'];dr=f['draft'];edition=f['edition'];page=f['page'];key=(edition,page,g['ownerSourceSHA'])
 if key in seen:return 'already-exact-scope',None
 p=packs.get(edition)
 if not p or not k['sourceGeometryBound'] or not p.get('nativeSkeleton') or not re.fullmatch(r'[a-f0-9]{64}',f.get('originalPageSHA','')):return 'no-exact-native-source',None
 n=p['nativeSkeleton'][page-1];units=n['units'];source=[u['orig'] for u in units];rows={r['ordinal']:r for r in k['rows']}
 if len(source)!=k['sourceCount'] or H(J(source))!=k['nativeSourceSHA'] or any(i>=len(source) or H(source[i])!=r['sourceSHA'] for i,r in rows.items()):return 'native-roster-or-row-source-mismatch',None
 geo=[rect(u,n['view']) for u in units]
 marker=[i for i in g['rows'] if rows[i]['sourceSHA']==g['ownerSourceSHA'] and rows[i].get('step')==g['number']]
 if len(marker)!=1 or not geo[marker[0]]:return 'no-exact-marker',None
 i=marker[0];mark=dr.get('mark')
 if not mark:return 'no-actual-mark',None
 detail=[j for j in g['rows'] if rows[j]['sourceSHA']==mark.get('detailSourceSHA') and rows[j]['targetSHA']==mark.get('detailTargetSHA')]
 if len(detail)!=1:return 'no-approved-action-detail',None
 j=detail[0]
 if markerOnly.fullmatch(source[i]) and j==i:return 'marker-only-no-approved-action',None
 # Exact existing actual selected translated members. Add linked native
 # occurrences only when they belong to that same approved whole owner.
 members={i,j}
 for ss,ts in mark.get('detailMembers',[]):
  m=[q for q in g['rows'] if rows[q]['sourceSHA']==ss and rows[q]['targetSHA']==ts]
  if len(m)!=1:return 'ambiguous-action-members',None
  members.add(m[0])
 for n0 in list(members):
  members.update(rows[n0].get('sourceGroup',{}).get('memberOrdinals',[]))
 # Inline/source continuation may be independently accepted as the same
 # current step, but only the contiguous already-owned complete reading
 # before any explicit another caption/section/condition.
 for q in range(max(members)+1,len(source)):
  if q not in g['rows'] or q not in rows or not geo[q] or rows[q].get('step') is not None or rows[q].get('caption') or caption.match(source[q]) or heading.match(source[q]) or note.match(source[q]) or footer.search(source[q]) or rows[q].get('safetyReference') or 'condition' in rows[q].get('conceptRoles',[]):break
  if rows[q].get('stepOwnerSHA')!=g['ownerSourceSHA']:break
  if not dangling.search(source[max(members)]) and not (q==max(members)+1 and source[q] and source[q][0].islower()):break
  members.add(q)
 ids=sorted(members)
 if any(q not in g['rows'] or q not in rows or not geo[q] or (q!=i and (rows[q].get('step') is not None or rows[q].get('stepOwnerSHA')!=g['ownerSourceSHA'] or rows[q].get('caption') or caption.match(source[q]) or heading.match(source[q]) or note.match(source[q]) or footer.search(source[q]))) for q in ids):return 'nonaction-or-unowned-member',None
 if markerOnly.fullmatch(source[i]) and len(ids)<2:return 'no-complete-action-body',None
 area=union([geo[q] for q in ids])
 if any(q not in ids and b and overlap(area,b) for q,b in enumerate(geo)):return 'body-union-overlaps-other-native-row',None
 # No incomplete source sentence can be presented as complete. Existing
 # independently selected action remains held if it actually ends dangling.
 closed=not dangling.search(source[ids[-1]])
 if not closed and (dr.get('held') is False or '不完整' in f['reason'] or re.search(r'stops|fragment|continues|續接|不完整|缺.*續行',f['reason'],re.I)):return 'source-action-incomplete',None
 ownfig=figs(' '.join(source[q] for q in ids));prevfig=set()
 for prev in k['procedures']:
  if prev['ownerSourceSHA']==g['ownerSourceSHA']:continue
  mk=[q for q in prev['rows'] if q in rows and rows[q]['sourceSHA']==prev['ownerSourceSHA']]
  if len(mk)!=1 or not geo[mk[0]] or geo[mk[0]][1]>=area[1]:continue
  prevfig.update(figs(' '.join(source[q] for q in prev['rows'] if q in rows and not rows[q].get('caption') and not caption.match(source[q]))))
 foreign=[];priorCaption=None
 for q in g['rows']:
  if q in ids or not geo[q]:continue
  z=geo[q];names=figs(source[q]);before=z[1]+z[3]<area[1];after=z[1]>area[1]+area[3]
  if before and caption.match(source[q]) and names and names.isdisjoint(ownfig) and names.issubset(prevfig):
   foreign.append((q,'preceding-caption'));priorCaption=q;continue
  if before and priorCaption is not None and q==priorCaption+1 and not caption.match(source[q]) and not rows[q].get('conceptRoles') and not rows[q].get('safetyReference') and not rows[q].get('step') and geo[priorCaption][0]<=z[0]<=geo[priorCaption][0]+geo[priorCaption][2] and z[1]>=geo[priorCaption][1]+geo[priorCaption][3] and not markerOnly.fullmatch(source[q]):
   # Exact short source continuation of preceding caption. Do not infer
   # relationship when its text is action/condition or sentence.
   if source[q] and source[q][0].islower() and not note.match(source[q]) and not footer.search(source[q]):
    foreign.append((q,'preceding-caption-continuation'));priorCaption=q;continue
  priorCaption=None
  if after and heading.match(source[q]) and not note.match(source[q]) and not rows[q].get('safetyReference'):
   later=[x for x in k['procedures'] if x['ownerSourceSHA']!=g['ownerSourceSHA'] and any(t in rows and rows[t]['sourceSHA']==x['ownerSourceSHA'] and geo[t] and geo[t][1]>z[1]+z[3] for t in x['rows'])]
   if any(any(t['ownerSourceSHA']==x['ownerSourceSHA'] and rows[q]['translation'] in t['title'] for t in k.get('sectionTitles',[])) for x in later):foreign.append((q,'following-section-heading'))
  elif after and footer.search(source[q]) and not rows[q].get('safetyReference'):foreign.append((q,'following-reference-footer'))
 # Source body crop and red marker are independent. Preserve known relevant
 # photo/condition context unless the actual selected crop misses body or
 # includes one of our strictly proved foreign geometry rows.
 mr=mark['rect'];markRect=[mr['x'],mr['y'],mr['w'],mr['h']];crop=dr['rect'];narrow=not contains(crop,area) or any(overlap(crop,geo[q]) for q,_ in foreign)
 markDiff=not contains(markRect,area)
 if not (narrow or markDiff or foreign):return 'no-material-current-body-scope-change',None
 if not closed and not markDiff and not foreign:return 'incomplete-source-action-no-material-safe-fix',None
 def member(q):
  r=rows[q];return {k:r[k] for k in ('ordinal','sourceSHA','targetSHA','evidenceSHA')}|{'rect':geo[q]}
 scope={'sourceId':f['id'],'edition':edition,'page':page,'nativeSourceSHA':k['nativeSourceSHA'],'originalPageSHA':f['originalPageSHA'],'visualEvidence':{'slide':f['slide'],'pngSHA':f['pngSHA'],'nativeXMLSHA':f['nativeXMLSHA']},'ownerSourceSHA':g['ownerSourceSHA'],'number':g['number'],'previousRows':g['rows'],'previousRect':g['rect'],'actionMembers':[member(q) for q in ids],'actionRect':area,'foreign':[member(q)|{'role':role} for q,role in foreign],'narrowCrop':narrow,'fullActionMark':markDiff,'closedAction':closed,'sourceOnly':True,'operationAuthority':False}
 return 'source-scope-proven',scope
for f in load(a.source_map):
 why,s=process(f)
 x={k:f[k] for k in ('id','slide','page','step','pngSHA','nativeXMLSHA')};x['disposition']=why
 if s:
  seen.add((s['edition'],s['page'],s['ownerSourceSHA']));scopes.append(s);x['scope']={'ownerSourceSHA':s['ownerSourceSHA'],'crop':s['narrowCrop'],'mark':s['fullActionMark'],'foreign':len(s['foreign'])}
 audit.append(x)
a.output.write_text(json.dumps({'schema':'exact-existing-native-procedure-body-scope-v1','sourceOnly':True,'operationAuthority':False,'scopes':scopes},ensure_ascii=False,indent=2)+'\n')
a.audit.write_text(json.dumps({'counts':dict(collections.Counter(x['disposition'] for x in audit)),'entries':audit},ensure_ascii=False,indent=2)+'\n')
print('scope count',len(scopes),'new',len(scopes)-len(old['scopes']),collections.Counter(x['disposition'] for x in audit))
