"""Generate compact source-only table geometry from authorized retained source data.
No PDF parsing, screenshots, OCR, model calls, translation or new operation authority.
"""
import argparse
import hashlib
import json
from pathlib import Path
from manual_pdf_product_tables import derive_product_table, HEADING
ap=argparse.ArgumentParser()
for flag in ('catalogue','source-pack','qualified-ledger','output'):
    ap.add_argument('--'+flag,type=Path,required=True)
a=ap.parse_args()
read=lambda f:json.loads(f.read_bytes())
hashfile=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
catalog=read(a.catalogue);raw={d['id']:d for d in read(a.source_pack)}
ledger=read(a.qualified_ledger);qualified=ledger['priorQualified'];assert len(qualified)==ledger['cumulativeQualified']
tables=[];held=[]
for d in catalog['documents']:
    assert raw[d['id']]['rawSHA']==d['sourceSHA'] and raw[d['id']]['pages']==len(d['pages'])
    for p in d['pages']:
        key=d['id']+':'+str(p['page']);n=raw[d['id']]['nativeSkeleton'][p['page']-1]
        if not any(HEADING.fullmatch(u['orig'].strip()) for u in n['units']):
            continue
        if key not in qualified:
            held.append({'key':key,'reason':'translation-unqualified'})
            continue
        table=derive_product_table(d,p,n)
        if not table:
            held.append({'key':key,'reason':'native-source-role-or-roster-unbound'})
            continue
        tables.append(table)
result={'schema':'manual-current-native-product-table-source-proof-v1','qualifiedLedgerSHA':hashfile(a.qualified_ledger),'sourcePackSHA':hashfile(a.source_pack),'sourceOnly':True,'operationAuthority':False,'tables':tables,'held':held}
a.output.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n')
print(len(tables),'exact source table scopes',sum(sum(r['role']=='product' for r in t['rows']) for t in tables),'source product rows;',len(held),'held')
