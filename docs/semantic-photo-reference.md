# 視覺特徵參考資料查找（候選、不等同辨識或操作核准）

這是視覺檢索，不是生成式 VLM。先重用完全相符、經校對的原始圖片 SHA 關聯；高可信 UI 的 OCR／畫面差異仍依既有路徑。只有需要找原廠圖片參考時，使用明確授權的私有 AI 主機進行兩張照片的特徵抽取，按雙張各自最接近來源的分數中較低者排列。顯示兩張各自的相似度及候選來源；即使全都不適用也可能有最接近者，不自動套用、不自動畫框。使用者可選擇原廠參考及加入明確標示「未證實本圖」的可編輯說明，仍不是實際操作證明。未知照片和動作語意仍須獨立確認。未以小樣本調整門檻。

## Model and attribution

- Meta DINOv2, Apache-2.0. Base model: https://huggingface.co/facebook/dinov2-small, revision `ed25f3a31f01632728cabb09d1542f84ab7b0056`; see https://github.com/facebookresearch/dinov2/blob/main/MODEL_CARD.md.
- Third-party conversion (not issued by Meta): https://huggingface.co/ipsilondev/dinov2-small-onnx , revision `b5c7415ae507fcb621de3efac37c6ffa24eaa9e5`, published Apache-2.0. `model_quantized.onnx`, 25,127,916 bytes, SHA-256 `43d7519c3706c5453f1e616923f34f5b7ecba2f97eb2111d7d0bac73b276f333`. Conversion uses Xenova's FP32 ONNX export revision `c2bb04a51fab207c420665f1946016107bffc701` with SHA `83141175ec78b4ff9a2bb58a4c7c264ba0054d1c2e122e5a8114b79a8d4179ea`, per-channel dynamic QInt8 MatMul; conversion source and model attribution in pinned repository. Existing source relation imagehash concept retains referenced BSD-2-Clause attribution in photo-reference.js.
- CPU ORT native Node, existing ONNX Runtime 1.21.0 on tested machine, Python Pillow and NumPy decoder, no new client install. Preprocessing: EXIF orientation, RGB, full 224×224 bilinear resize, published ImageNet mean/std, NCHW, CLS L2 norm, 384 vector. No weight or raw original photo is included in public repository. The optional shared host explicitly configures a locally verified weight path via SOP_SEMANTIC_MODEL_FILE, existing private ingress and bearer authentication; mount only loopback, no publicly exposed model port. A1 Linux ARM dependency availability and authenticated production ingress still require separate verification. No browser VLM or browser DINO runtime is claimed qualified by this test.
- Authenticated features endpoint receives only explicitly consented current exact pair; raw images are not written to disk. Model loaded only on demand for missing source SHAs; released after request, retained descriptors only in bounded memory cache (256 default). Same-asset source vectors are generated once per index build, kept in imported local source records and existing backup. Model and image SHA and normalized vectors validated. Distinct model version is not compatible silently. Source indexing tool uses optional environment configuration, not user workflow; existing browser supports importing its compact JSON. No automatic source download or authority.

## Actual bounded proof (not a benchmark guarantee)

Mac CPU, two native ORT threads, six original/public real image examples: three actual Foamtec same-source ScrubPAD figures with differing state/view, one visually comparable but distinct abrasive tip figure, two unrelated real public photos. Cold session 84.67 ms; inference 24.20–25.29 ms per photo, decoder/preprocessing 58–149 ms including child startup; sampled peak RSS 210 MiB. All three same-source queries placed the two other same-source photos first (cosines 0.807–0.825). Distinct tip 0.068–0.159, unrelated 0.210–0.296. Existing dHash missed cross-view retrieval at its existing 0.86 threshold and sometimes ranked unrelated above true same-source. This tiny dataset does **not** validate general recognition accuracy. Exact actual authenticated loopback feature route using real source index and mixed true/incorrect part query completed 229 ms; exact repeated SHA cache returned identical descriptors in ~1 ms; low mixed-pair ranking remained reference-only. Raw test source/weights/receipts held privately; CI mock checks protocol, data binding, packaged browser interaction, and no automatic instruction approval. No production A1 latency or deployment was tested.

## 本機手冊來源索引及已核對圖說

既有原廠圖片關聯 JSON 可選擇包含 `sourceIndex`（`sop-manual-source-metadata-v1`）與每組圖片的 `sop-exact-manual-pair-lineage-v1`。在同一個「匯入原廠來源」入口匯入即可，不另設一套資料庫或模型。索引保存原稿版本 SHA、頁號、明示 Step 和圖號的來源雜湊、已存圖像 owner、尺寸及座標（未知仍是未知），不附整冊原文或原圖。既有無 lineage 的關聯檔仍可使用；新 metadata 可補充尚無原圖盤點的頁。同一已知版本或已核對來源不同時拒絕覆蓋。這些資料與原廠已核對圖對一起留在本機備份。

圖片與完整已核對步驟必須符合 exact source 版次、頁、來源原文及中文雜湊、真實頁證據和各圖原始 decoded SHA/原圖 xref/位置/圖說；圖片自身另以原始檔案 SHA 比對，任一欄不符則不能套用此原廠草稿。完整圖對來自「待處理狀態 → 原廠示範動作」時，明確標示非清潔完成結果。無圖對、僅一張相符、反序或相似圖片均不會自動產生原廠操作草稿或紅框。局部輕量相似分數按兩張各別較低分排序，不能以一張類似取代完整圖對證據；相似內容仍須人核對。

維護端既有 `scripts/build-photo-reference-index.cjs` 可讀經獨立驗證的來源 manifest 與其同目錄已核對原圖，輸出不含原圖檔案或路徑的可匯入索引。實際私有驗收使用既存公開手冊原文與核對譯文，僅取兩頁已確認原始圖對，保留原始 SHA 與來源；未重新解析全頁、OCR 或啟動 AI。其餘手冊 metadata 只定位來源，不能自動生成專業操作說明。公開 CI 使用既有無敏感資料的測試 fixture 驗證舊格式、exact lineage、實際桌面／手機匯入、來源草稿、反序及備份，不發佈私人實驗資料。

### 預設內建、直接使用

正式網頁內建精簡手冊來源索引，毋須下載或手動匯入；首次核對來源時只讀同站目前約 463 KB 的 JSON，沒有另外載入模型。51 份／384 頁是**來源定位資料**，其中 232 頁有既存原圖 inventory（含碎條；455 個唯一有命名 xref、位置及可用尺寸的圖資），不是已核對的操作數或已完成翻譯的頁數。目前開放 16 組經實際核對的圖對直接產生原廠參考草稿。原始長句／圖說不隨網頁公開，只有短摘要、原句與原圖 SHA、核對證據與原始版次頁碼；整份內建 JSON 獨立固定指紋。外部匯入不得以摘要旗標冒充內建索引。自訂關聯仍可匯入、保留及備份，與內建同一核對證據才可選用完整自訂讀法；不一致關聯不自動套用。內建資料不複製至每個使用者的編輯備份，不含原圖、整份手冊或未核譯文。

已核圖對區分四種原廠來源：待處理狀態與示範動作、處理前後狀態、先後兩個示範動作、示範動作及後續原廠圖示狀態。前後狀態不等同中間操作已被拍到；同一圖號的前後圖必須另有原頁獨立狀態標籤證據。所有照片只供原廠方法參考，不代表真實已執行或核准現場操作。

2026-12-31 增量：由已驗收的四個原稿頁與既存源資料查回 12 張真實原廠圖，不重新辨識。依除氣腔室內壁擦拭／刷洗／擦拭，以及三套研磨墊卸除沉積物之原廠圖示核對 11 組關聯，其中 Foamtec-34 與既有 Foamtec-06 使用同一張研磨墊狀態及清除示範原圖；保留兩冊原廠來源定位，執行期不重複建圖對，因此實際新增 10 組，各圖須與現行原稿、既有解碼原圖雜湊、頁內印刷圖號位置、已核來源譯文相符。可直接處理連續三張已知來源圖，不要求使用者啟用 VLM。未核來源或相似照片不自動套用，原廠示意結果不等於現場驗收。

### 可累積的來源概念知識（非操作核准）

以已核頁的現有 audit、原稿頁列、已核譯文及既有翻譯詞庫交叉一次批次建立。僅發布來源版次、頁/原文/譯文/audit 雜湊、有出處的術語和角色類型，並清楚區分直接頁 audit 和歷史保管/語意證據；不發布原文、譯文全文或照片。最新 164 已接受頁中，72 頁有直接可核的完整 audit，另 46 頁有完整歷史 archive custody 與相同來源版次、現行語意判斷（包括經確認的 IPA／異丙醇（IPA）等義）來源證據，116 頁/38 份可抽取概念，共 802 個來源列、其中 418 列帶角色、1293 個詞庫來源關聯；這不是 802 個已理解圖片，也不是操作核准。其他頁保留來源定位來待後續證據。來源圖/SOP 確切相符優先，只有未知圖的既有 OCR 閱讀查找候選，兩個以上相關詞或明確限定的來源可檢索；候選顯示來源頁與詞，不生成操作、框或結果，不污染人工修改的步驟。不同字典版次/偽造權限不能裝載。
