"""Source-native product table projection, never infer a missing translation or action."""
import hashlib
import json
import math
import re

def J(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))

def H(value):
    return hashlib.sha256((value if isinstance(value, str) else J(value)).encode()).hexdigest()

HEADING = re.compile(r'^(?:required supplies|vacuum chamber products|(?:required )?materials(?: list)?|supplies|consumables|parts list|required tools|equipment and materials)\s*[:：]?$', re.I)
QUANTITY = re.compile(r'^\s*\d+(?:\s*[-–]\s*\d+)?\s*(?:ea\.?|each|pcs\.?|pieces?)\s*$', re.I)
SKU = re.compile(r'^[A-Z][A-Z0-9-]*\d[A-Z0-9-]*(?:\s+(?:and|&|or)\s+[A-Z][A-Z0-9-]*\d[A-Z0-9-]*)*$', re.I)
PRODUCT = re.compile(r'^\s*(?:[•●◦*\-\x83]\s*)?\(\s*\d+(?:\s*[-–]\s*\d+)?\s*\)\s*\S', re.I)
KIT = re.compile(r'\b(?:PM\s*Kit|P/N|part number)\b|^HT\d[\w-]+\s*$', re.I)
LIST_CONTEXT = re.compile(r'^\s*(?:not included in|included in|optional|additional)(?:\s+.*)?$', re.I)
FOOTER = re.compile(r'^(?:https?://|www\.)|\bthis document\b.*\breference only\b|\b(?:registered )?trademarks?\b', re.I)

def native_rect(unit, view):
    m, w, h = view['transform'], view['width'], view['height']
    points = []
    for b in unit.get('boxes', []):
        x, y, bw, bh = (b[k] for k in ('x', 'y', 'w', 'h'))
        if not all(math.isfinite(v) for v in (x,y,bw,bh)) or bw <= 0 or bh <= 0:
            return None
        points.extend(((m[0]*u+m[2]*v+m[4])/w, (m[1]*u+m[3]*v+m[5])/h)
                      for u,v in ((x,y),(x+bw,y),(x,y+bh),(x+bw,y+bh)))
    if not points:
        return None
    l,t=min(p[0] for p in points),min(p[1] for p in points)
    r,b=max(p[0] for p in points),max(p[1] for p in points)
    return [l,t,r-l,b-t] if 0<=l<r<=1 and 0<=t<b<=1 else None

def overlap_y(a,b):
    return max(a[1],b[1]) < min(a[1]+a[3],b[1]+b[3])

def derive_product_table(doc, page, native):
    """Only exact same-source rosters and authored material headings qualify."""
    units=native['units'];view=native['view'];lines=[u['orig'] for u in units]
    if H(lines)!=page['nativeSourceSHA'] or [view['width'],view['height'],view['rotation']]!=page['view']:
        return None
    if len(lines)!=page['sourceCount'] or any(H(lines[r['ordinal']])!=r['sourceSHA'] for r in page['rows']):
        return None
    rects=[native_rect(u,view) for u in units]
    heads=[i for i,s in enumerate(lines) if HEADING.fullmatch(s.strip()) and rects[i]]
    if len(heads)!=1:
        return None
    heading=heads[0];start=rects[heading][1]+rects[heading][3]
    def pin(i):
        return {'ordinal':i,'sourceSHA':H(lines[i]),'rect':rects[i]}
    def cell(role,ids):
        return {'role':role,'members':[pin(i) for i in ids]}
    following=[i for i,s in enumerate(lines) if rects[i] and rects[i][1]>=start]
    qty=[i for i in following if QUANTITY.fullmatch(lines[i].strip())]
    rows=[];used=set();columns=[]
    if qty:
        # Native columns: exact same authored baseline and ordered
        # non-overlapping source cell rectangles. No inferred SKU or quantity.
        columns=['quantity','sku','name']
        for i in sorted(qty,key=lambda n:rects[n][1]):
            a=rects[i]
            right=[k for k in following if k!=i and k not in used and rects[k][0]>=a[0]+a[2] and overlap_y(a,rects[k])]
            sku=[k for k in right if SKU.fullmatch(lines[k].strip())]
            if len(sku)!=1:
                return None
            j=sku[0];s=rects[j]
            desc=[k for k in right if k!=j and rects[k][0]>=s[0]+s[2] and not QUANTITY.fullmatch(lines[k].strip()) and not FOOTER.search(lines[k])]
            if not desc:
                return None
            desc.sort(key=lambda n:rects[n][0]);ids=[i,j,*desc]
            if len(set(ids))!=len(ids) or any(k in used for k in ids):
                return None
            used.update(ids);rows.append({'role':'product','cells':[cell('quantity',[i]),cell('sku',[j]),cell('name',desc)]})
    else:
        columns=['item'];items=[i for i in following if PRODUCT.match(lines[i])]
        if not items:
            return None
        items.sort();start_item,end_item=items[0],items[-1]
        byOrdinal={r['ordinal']:r for r in page['rows']}
        for i in range(start_item,end_item+1):
            if i in used or not rects[i]:
                continue
            if i in items:
                ids=[i]
                # A verified whole source span may contain an authored
                # continuation. Do not split or duplicate the complete target.
                group=byOrdinal.get(i,{}).get('sourceGroup')
                if group and group['memberOrdinals'][0]==i:
                    ids=group['memberOrdinals']
                    if any(n not in following or n in used or not rects[n] for n in ids):
                        return None
                used.update(ids);rows.append({'role':'product','cells':[cell('item',ids)]})
            elif LIST_CONTEXT.fullmatch(lines[i].strip()):
                used.add(i);rows.append({'role':'context','cells':[cell('item',[i])]})
        if not all(i in used for i in items):
            return None
    if not rows:
        return None
    first=min(used);top=min(rects[i][1] for i in used)
    potential=[i for i in following if i not in used and i<first and rects[i][1]<top and not FOOTER.search(lines[i])]
    context=potential if any(KIT.search(lines[i]) for i in potential) else []
    bottom=max(rects[i][1]+rects[i][3] for i in used)
    footer=[i for i in following if i not in used and i not in context and rects[i][1]>=bottom and FOOTER.search(lines[i])]
    footer.sort(key=lambda i:(rects[i][1],rects[i][0]))
    # No assigned role may repeat a native source owner.
    allids=[heading,*context,*[m['ordinal'] for row in rows for c in row['cells'] for m in c['members']],*footer]
    if len(allids)!=len(set(allids)):
        return None
    result={'schema':'manual-native-product-table-v1','sourceId':doc['id'],'edition':doc['sourceSHA'],'page':page['page'],'nativeSourceSHA':page['nativeSourceSHA'],'sourceView':page['view'],'heading':pin(heading),'context':[pin(i) for i in context],'columns':columns,'rows':rows,'footer':[pin(i) for i in footer],'sourceOnly':True,'operationAuthority':False}
    result['sourceEvidenceSHA']=H(result)
    return result
