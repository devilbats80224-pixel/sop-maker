import base64,hashlib,json,sys,time,urllib.request,os,subprocess
from pathlib import Path
D=Path('qwen-public-proof')
def sha(x):return hashlib.sha256(x).hexdigest()
def fetch(url,expected):
 req=urllib.request.Request(url,headers={'User-Agent':'FabHub-public-QA/1.0'})
 with urllib.request.urlopen(req,timeout=90) as r: b=r.read()
 assert sha(b)==expected,(url,sha(b),expected)
 return b
def prep():
 from PIL import Image,ImageChops
 D.mkdir(exist_ok=True)
 base=Path('tests/fixtures/visual-transition-public')
 raw=(base/'cached-reading.json').read_bytes()
 assert sha(raw)=='b262514bc834ae72fa90a20fd3c30c281212ec22441db7f5568ed936a45cf20d'
 docs=json.loads(raw); steps=docs['steps']; assert len(steps)==4
 evidence=[]
 originals=[]
 for i,s in enumerate(steps,1):
  f=f'ui-{i:02}.png'; b=(base/f'{i:02}.png').read_bytes();assert sha(b)==s['sha'];(D/f).write_bytes(b)
  orig=Image.open(D/f).convert('RGB'); originals.append(orig)
  pic=orig.copy();pic.thumbnail((960,960));pic.save(D/(f+'.jpg'),quality=88)
  # raw machine observations only; no expected answer
  c=s['ocrReading']['candidates'];focus=[x for x in c if (x['rect']['y']<.2 or .35<x['rect']['y']<.58) and x['confidence']>=.55]
  focus=sorted(focus,key=lambda x:(-len(x['text']),-x['confidence']))[:12]
  evidence.append({'image':i,'sourceSHA':s['sha'],'ocr':[{'text':x['text'],'confidence':x['confidence'],'rect':x['rect']} for x in focus]})
 for i in range(1,4):
  a,b=originals[i-1],originals[i]
  bbox=ImageChops.difference(a,b).convert('L').point(lambda p:255 if p>24 else 0).getbbox()
  evidence[i]['pixelChangedBBox']=bbox
 # Owner-approved exact public manufacturer manual; extract only p2 photographic objects locally.
 source_url='https://www.foamtecintlwcc.com/wp-content/uploads/2022/10/amat-degas-3rd-gen.pdf'
 source_sha='bff1e8332c9d8b8d0adb7d3edeb743a56c362498d70a094d9d7c8c846f9b6b67'
 pdf=D/'public-source.pdf';pdf.write_bytes(fetch(source_url,source_sha))
 subprocess.run(['pdfimages','-f','2','-l','2','-j',str(pdf),str(D/'manual-photo')],check=True)
 original=sorted(D.glob('manual-photo-*.jpg'));assert len(original)==3
 assert [Image.open(p).size for p in original]==[(371,316),(371,316),(422,372)]
 assert [sha(p.read_bytes()) for p in original]==['67734d736ca7c6c0806ef3c79d0a9f760a09095ef22fbd5feb636612c134790d','a1b796f534507adacd0f3526066c90d04bd000eef7dfea8d5c62dc9617688ebb','5eb3346f47c4de83679884a32fad110cebb8cd72ea10e72eb76978f9b535230c']
 for p in original:
  img=Image.open(p).convert('RGB');img.save(D/(p.name+'.jpg'),quality=94)
 # Exact source identity and modest direct-source annotations; not model answer or approval of a translated draft.
 manual={'sourceURL':source_url,'sourceSHA':source_sha,'page':2,'photoFiles':[p.name for p in original],'photoSHA':[sha(p.read_bytes()) for p in original],'model':'AMAT Endura Degas Chamber; source covers generations 1 and 3','originalSourceEvidence':[{'id':'fo08:p2:fig1-2','description':'Fig 1 & 2: Removing Degas Heater lift ring'},{'id':'fo08:p2:fig3','description':'Fig 3: HT9423 CushionPAD and Degas Heater lift ring'}],'sourceStatus':'Exact publisher source, not approval of the overall translated manual'}
 pdf.unlink()
 (D/'input-evidence.json').write_text(json.dumps({'fixtureCommit':'71739847bfefd8a8c5770cf9f36a8c6936c6db8d','ocrCacheSha':sha(raw),'ui':evidence,'manual':manual},ensure_ascii=False,indent=2))
def infer(case):
 evidence=json.loads((D/'input-evidence.json').read_text())
 if case=='ui':
  files=[D/(f'ui-{i:02}.png.jpg') for i in range(1,5)]
  prompt='依序比較這四張實際網頁截圖。對每組相鄰圖用繁體中文分別說出可見變化、最可能操作（精確可見按鈕名稱與位置，辨不出請說未知）、操作結果，不可把假設說成事實。下列是機器OCR與像素差原始觀察，可能讀錯，必須以圖片核實，不是正解：'+json.dumps(evidence['ui'],ensure_ascii=False)
 elif case in ('manual-blind','manual-context'):
  files=[D/(p+'.jpg') for p in evidence['manual']['photoFiles']]
  prompt='以下三張依序的真實設備照片。用繁體中文分開寫：每張圖可見物件/狀態、相鄰照片實際可見的變化、可能操作、未能從照片確定的細節。不可猜機型、安全參數或跨機台套用程序，不能從一張照片推斷整套流程。'
  if case=='manual-context':
   prompt+=' 下列為同一份精確公開原廠手冊、同頁同圖號的檢索資料（來源，不是期待回答）。分清照片觀察與手冊依據；若引用手冊附 evidence ID：'+json.dumps({k:evidence['manual'][k] for k in ['sourceSHA','page','model','originalSourceEvidence']},ensure_ascii=False)
 else: raise ValueError(case)
 body={'model':'qwen3-vl:2b-instruct-q4_K_M','messages':[{'role':'user','content':prompt,'images':[base64.b64encode(p.read_bytes()).decode() for p in files]}],'stream':True,'think':False,'keep_alive':'10m','options':{'num_thread':4,'num_gpu':0,'num_ctx':8192,'num_predict':260,'temperature':0.0,'seed':42}}
 o=D/(case+'-raw.jsonl'); t=time.perf_counter()
 (D/(case+'-request-meta.json')).write_text(json.dumps({'files':[p.name for p in files],'sha':[sha(p.read_bytes()) for p in files],'prompt':prompt,'started':time.time(),'options':body['options']},ensure_ascii=False,indent=2))
 req=urllib.request.Request('http://127.0.0.1:11434/api/chat',data=json.dumps(body).encode(),headers={'Content-Type':'application/json'})
 try:
  with urllib.request.urlopen(req,timeout=115) as r,o.open('w') as fp:
   for line in r:
    d=json.loads(line)
    fp.write(json.dumps({'elapsedSeconds':time.perf_counter()-t,'response':d},ensure_ascii=False)+'\n');fp.flush()
    if d.get('error'):raise RuntimeError(d['error'])
 except Exception as e:
  (D/(case+'-error.txt')).write_text(str(e));raise
if __name__=='__main__':
 if sys.argv[1]=='prepare':prep()
 else:infer(sys.argv[1])
