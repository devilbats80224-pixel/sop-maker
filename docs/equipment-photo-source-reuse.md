# 設備真圖的原廠來源重用

本功能不使用 VLM，也不依賴外部運算。它重用已驗收的原廠操作說明、原圖識別、來源證據及既有譯文。新增資料從既存原稿指定頁擷取，不重新解析整份手冊。

首批正式原廠照片知識有 30 個不重複的來源影像特徵、23 條有來源的操作／圖對關聯，其中 16 條承接既有來源，7 條新增或交叉來源。Foamtec-17 第2頁的三張原圖與既有兩冊相同，保留不同原廠來源證據而非增加虛假的獨立照片數。其餘新增照片分別包含 Metal ETCH 腔室初次擦拭、Producer 加熱器刷洗／擦拭、VAT 閥內部以及 Degas 海綿準備／擦拭。分開記錄原廠已核的動作句、圖號、用途及部位，不能用一個泛化句子覆蓋不同介質、零件、程序或未拍到的中間步驟。

辨識使用區域平均亮度與色彩、局部梯度相關性和唯一來源差距，對同一來源圖的縮放、JPEG 重編碼容許差異；不是像素一致檢查、不是一般任意照片語意分類。需要前後兩張均能唯一對應原廠來源且圖序成立，才提供明確標記「原廠方法參考（非現場動作證明）」的草稿，不繪製新圖框。不同來源的同類方法只提示分別參考，反序和不同部位保持待核對；不允許照片相似就推論已完成操作。既有個人已確認案例、既有精確原圖及畫面狀態證據仍優先。

實際候選驗收：30 個原圖共 89 張不同縮放／重新編碼的真圖均找到相應原廠來源，23 組真圖關聯皆找到來源參考，850 組沒有既有圖對證據的非配對未誤轉為原廠圖對；兩張相關、未收錄的真原廠照片也沒有被判為已知來源。這是限定來源資料集的驗收，不是所有未見過角度/設備照片的準確率。單張對比本地描述器實測最大約 3ms（不含圖像解碼）；完整候選瀏覽器四組真圖縮放來源參考與反序／不同部分保持待核對共六組，約 100–125ms 生成相應草稿，沒有新增 OCR、外部請求或畫框。第二次整理同一資料沿用已核本機來源結果，未再讀取照片像素，也不重跑 OCR。這不是未知整份 SOP 的產出速度。

可在同一「知識庫 → 內建共用知識 → 原廠設備照片關聯」查詢來源、部位和作用；單筆本機停用不修改共同索引，既有原圖與新候選均遵從停用。完整備份包含本機停用與新資料來源指紋快照，舊備份仍然可讀。公開索引只放精簡統計特徵、短中文來源摘要、圖號與雜湊；不含原始設備照片、完整手冊或私人現場資料。匯入的快照不被安裝為正式可信索引。

## 共同研磨墊卸除與原圖版本關聯（增量）

從既存手冊目錄、已接受的 174 頁清冊及其原廠圖號篩選，不重作全 51 份 OCR。六頁新增 16 條來源關聯：DPS、Buffer、製程腔室、LAM 氧化物蝕刻及 4520 腔室研磨墊卸除，以及清潔海綿沖洗前後。原廠步驟與對應圖說皆逐來源對應；五頁的既存譯文已與原文勾稽，頁級採既存已接受清冊，並未冒稱重新取得其完整翻譯稽核；另有一頁沿用完整已存頁面稽核。網站只發布短摘要、定位雜湊與低解析度特徵，不發布原圖或全文。

Foamtec-23 的三圖完全沿用相同解碼的原圖。Foamtec-28 的三圖雖有不同編碼與尺寸，均和已知 Foamtec-17 圖組同照片；實際原圖並列審閱、原廠圖號和用途共同印證，建立明確可追溯的版本關聯，不必增加重複描述器。不曾如此審核的近似照片仍遵循相同唯一性門檻，不能直接合併。現有 41 個獨立原始照片特徵、3 個同源版本別名、39 條圖文關聯。真圖再編碼／縮放 131/131 命中、39/39 同來源關聯成立、1847 組非原廠配對零誤認；不同來源同功能仍只提示分別查閱，反序及不同用途維持待核對。最大本地匹配約 2.9ms（不含解碼）；實際作者入口 8 組真圖縮放驗收 5 來源參考、3 保留待核對，約 112–118ms，第二次未重讀照片、無新 OCR/外部請求、未生成任何假框。這不能代表能理解未見過的真實設備照片或現場執行情形。

## 單張原廠比較用途（不等於前後操作）

Foamtec-10/22/23/28/34 的五個來源頁，各有兩個圖號，實際卻是同一張左右兩塊清潔布的照片。對應的既存原廠圖資索引、解碼來源指紋、圖說、原文及譯文皆確認相符；從一張原圖建立五條單圖比較關聯，不切成兩圖、沒有從比較照片推定現場操作，也不以圖中污漬量化清潔品質。獨立來源停用只移除對應參考，保留其他已核來源及使用者手動編輯。現為 42 個原始照片特徵、3 個同原圖編碼版本別名、39 個圖對來源與 5 個單圖比較來源。

單圖「辨識截圖」與整批「自動產生 SOP 草稿」可直接沿用同一來源辨識、寫入可編輯比較用途說明，不新增 OCR／模型呼叫／紅框；兩張由同一張比較圖變出的不同版本也只提供單圖比較、前後配對待核對。原廠照片比較標題及來源說明在 HTML、Markdown、PPTX、DOCX 都保留；不強制把觀察寫成編號操作，使用者修改的說明也保留。新增照片與完整既有圖源競爭測試 134/134 變體、39/39 圖對、1935 個非原廠配對 0 誤轉；實際真圖單張、批次及兩圖負例都通過，未重辨識，第二次未重讀照片。未知照片仍不能因此自動生成技術操作。

## 原廠機型限定的用途與操作限制（增量）

使用最新 200 頁既有獨立合格清冊、五頁完整已存實際稽核，新增 7 張原始照片及 7 條單圖用途／限制來源關聯。適用型號均保留原廠來源、圖號與部位：AMAT Producer 加熱器（原廠禁止刷洗區、須依 AMAT 程序的 300 mil 間距、製程套件必須依正確程序及安全規範處理）、LAM 9600 VAT valve（渦輪泵密封件禁刷條件與馬達鄰近區域不可混淆）、Implant Quantum-X 靜電吸盤防護、LAM 2300 電極該步驟無塵泡棉擦拭片限制。只有原廠明確內容才寫入；一張加熱器原始影像沒有文件向量指示，不能從原圖自行定位允許刷洗區域，距離也不可由照片憑空量測。限制保留原數值／單位及前提，不可跨機型套用，不轉成通用的操作指令。

目前正式候選 49 張不同原始照片、3 同照片版本別名、39 原廠圖對、12 單圖比較／用途限制來源。新增與原有來源共同競爭結果：154/154 真縮放／再編碼照片認回原廠來源、39/39 既有圖對保住、2607 非原廠圖對 0 誤認。真作者入口 7 原圖用途／限制與 2 組負例（禁刷密封件與鄰近位置、跨機型）皆確認約 73–120ms，無新增 OCR／外部請求／虛構框，第二次未重讀照片；兩個雙圖負例只保留各照片的獨立來源用途或限制，不組成已完成操作。實際加熱器限制匯出 HTML／MD／PPTX／DOCX 皆保留，未把限制當編號動作。這些證據不代表任意未見過的現場設備照片均能正確辨識。

## 手邊既有原廠圖文用途共同批次（增量）

以既有 200 頁獨立合格清冊、原廠來源索引、保存的原文來源位置與已存譯文批次選出 58 個明確用途圖說，組成 49 筆原圖來源候選。44 個新解碼來源原圖的 PDF SHA、圖片運算元／圖位與原始圖資指紋一次檢核，整批真圖並列核閱；同來源圖的不同編碼不增加獨立照片數，另有三個經原圖確認的版本別名。27 頁的完整逐頁既有稽核直接沿用（30 筆來源）；18 筆來源以既有獨立合格清冊與精確來源圖說／對應譯文印證，不冒稱重新取得完整逐頁稽核。Foamtec-23 第9頁圖26的原廠操作譯文在現有證據仍待核，保留未納入，沒有猜譯或借相似圖。

本次 48 筆新來源（57個圖號，40 頁；9 比較、11 限制、28 用途）包括清潔工具準備、腔室與電極擦拭／刷洗／沖洗、研磨墊卸除、清潔布比較等。原廠圖同一張可能出現在多份不同機型手冊；依各來源與機型分開保存用途與前提，原廠註記不同者也不被第一筆來源覆蓋。去離子水、異丙醇（IPA）、研磨墊 Grit、至少 15 分鐘等條件維持各來源限定；從原始圖片無法辨識的實際機型、介質、品質、操作完成與圖位不得猜測。沒有文件向量指示的照片不能自行推定精確可刷區域。

候選合計 89 張不同原始照片、6 個同原圖編碼版本別名、39 原廠圖對及 60 單圖用途／限制／比較來源（99關聯，覆蓋21冊、57頁原廠照片來源，不等於全51冊照片理解）。275/275 真照片縮放／再編碼變體、39/39 既有圖對、8877 組非原廠圖對零誤認；兩個實際未核原圖仍未匹配。實際產品批次一次加入45張不同編碼照片，48筆新來源用途同時產出，隨機相鄰44圖對全部待核對而非操作，整批在本機作者入口約222ms，第二次36ms（不含上傳、模板匯出）；零新OCR、零外部請求、零虛構框，第二次未重讀圖片。以上為有原廠來源的實際樣本，不是未知照片的普遍理解率。

### Incremental accepted-source expansion
The retained independently accepted translation ledger contains 203 pages. The embedded manual concepts now retain 1,582 source-only rows across 46 documents and 201 accepted pages (780 new rows across 85 previously uncovered pages); 34 of the new pages use retained complete audits, one uses historical custody and semantic evidence and 50 use the accepted ledger plus exact native source/target evidence. No new page translation or OCR was performed. The remaining two accepted pages without exact resolved links and five documents without accepted pages are not claimed as complete. Concept evidence tiers are visible in the existing shared knowledge catalog; photo rows include their original public source link. Per-row local disable and existing full backup semantics are retained.

In one private-source batch, 78 independently located original single-image references and 18 additional ordered manufacturer figure-pair references across six documented sequences. Four newly extracted original image encodings were established as the same physical photos as existing/other originals by direct side-by-side inspection and remain aliases; other source-specific model/part/caption references stay distinct. The public knowledge bundle has 147 original-photo descriptors, ten document-image aliases, 57 source-pair references and 138 single-image source contexts. Source photos are not published. Ambiguous caption-to-image geometry, duplicated figure identifiers, unresolved/incorrect caption translation and a source operator mismatch were held rather than guessed. The same photo used in multiple manuals is not proof of the equipment model, material, chronology or actual field operation.

Private real Chromium verification: 471/471 reencoded/rescaled variants, 57/57 exact documented source pairs, zero mistaken forward matches for 24,416 non-source-order combinations; unrelated and unqualified photos remain unidentified. A 70-image actual editor import returned 78 new source references, four documented adjacent pairs, and held the other 65 adjacent combinations. Auto-draft took 291 ms, repeat 29 ms; no OCR calls, external requests, repeated image reads or invented marks. This measures retrieval/draft assembly for these source images, not arbitrary unseen equipment understanding.

### Retained evidence correction and unnumbered original source photos
The two remaining accepted pages (Fo08 p13/p15) had no explicit unresolved array in the retained translation representation. The original accepted ledger links to a previously completed independent revalidation (exact original/body/image/layout and review evidence, no flags); the exact source/target body equals that retained version. Twenty source-only concept rows are therefore recovered without translation or OCR, bringing the catalog to 1,602 concepts across all 203 independently accepted pages of 46 manuals.

Fo31 p2's independent source-photo review identifies two original raster owners and the actual caption states. Both decoded source identities are already present as vetted Fo17 descriptors; the pair and single-photo contexts now retain the distinct Fo31 model and source reference. Fo05's unnumbered CMP and Lexan panel examples are bound to native caption positions and original raster operators, not invented printed figure numbers. The two polishing-head photographs have no independently located before/after captions and are not sequenced. RIT's original reticle-box photo is a public laboratory SOP context only, not manufacturer guidance. Tiny generic Yale P-7 symbols are not registered as equipment-operation photos.

Twelve affected source images (10 new descriptors and two previous source identities): 36/36 reencoded/rescaled variants, six documented pairs matched including the pre-existing Fo17 reference, zero forward false positives in 127 disallowed combinations; eight generic source symbols and unrelated screenshot remain unidentified. Actual editor batch 12 images, 12 new source contexts, four documented adjacent pairs, seven other adjacencies held, 187 ms and repeat 28 ms, zero OCR/external requests/repeated image reads. This is source-reference reuse, not arbitrary equipment inference.

### Latest independently accepted increment (209-page ledger)
Six additional independently accepted source/translation pages (Fo03, Fo10, Fo16, Fo20, Fo29 and TEL RIE) add 68 source-only concepts, bringing the index to 1,670 concepts across all 209 accepted pages and 46 manuals. The current original/translated image review and ledger hashes are retained in private receipts; no new translations or models were run. Exact source captions and resolved terminology only enter the concept index. Fo10/Fo20's two stale caption markers were independently reviewed unchanged in the original/output context and only those source-photo links are recovered.

Twenty additional source descriptors and reused original assets support 29 single-image contexts and 13 independently documented photo pairs, including clean-state comparisons, scrub-disk and sponge examples, and scoped AMAT PVD TxZ chamber/lid/gas-box/ESC references. TxZ's non-vacuum sealing restriction and ESC pressure/consumable conditions remain source-bound. The erroneous legacy cover caption reading for Fo14 p1 is not relied on; corresponding source photographs are bound through separately accepted, explicitly labeled pages 5–7. Fo04 logo-only extraction and unqualified transparent TEL OXS assets do not become equipment-photo relations.

The 25 affected genuine source images yielded 29 new contexts, six documented adjacent pairs and 18 held unrelated adjacencies in 221 ms, repeat 28 ms, no OCR/external requests/repeated reads. 75/75 affected image variations and 18/18 affected source-pair references passed; 588 disallowed forward combinations had zero false positive matches. Two logo negatives remained unknown. Source-retrieval speed only, not arbitrary photo inference.

### Accepted 212-page increment and cropped-source identity
Three more independently accepted pages (Fo21 p1, Fo07 p16, RIT p11) add 27 source-only concepts, now 1,697 across 212 accepted pages and 46 manuals. RIT p11 is document revision history, indexed as such only; no equipment-photo or operational-step relationship was invented. Independent actual source/translation review receipt hashes are retained.

TEL OXS original raster objects previously held for transparency were recovered from their exact authorized local PDF image owners; alpha exists only in the surrounding source-image edges (maximum observed 1.76% nonopaque pixels). Source RGBA was preserved losslessly and checked against the extracted original decoded content; alpha is not a translation quality or pixel-equality criterion. Source photo placement, nearby native source headings and accepted target content, and visible actual photo subjects were reviewed. The new TEL OXS source group preserves explicit equipment/part constraints and source-listed material differences; unnumbered photographic groupings are not independently numbered operations. The discrepancy between the two printed wipe dimensions is not resolved by the tool. Fo21 and TEL OXS cover comparisons are source-only before/after states; Fo07's grouped illustrations are not fabricated chronological operations.

Two original-photo variants (same cloth marks with a different encoding and an independently corroborated cropped source photograph) are registered as aliases of reviewed canonical source images. Each source's model and caption remain distinct. Alias descriptors are optional and source-pinned; ranking takes the strongest descriptor per single canonical image so aliases cannot compete against their own image; the established acceptance and competing-source margin remain unchanged. This does not grant authority to an unseen camera view or different equipment.

This increment adds 39 single-image references and five explicit source pairs (298 total photo relationships, 214 canonical original images, 12 aliases, 37 documents/121 source pages). The actual 39 affected image editor batch returned all 39 new source contexts, four documented adjacent pairs and 34 held other adjacencies, 248 ms and repeat 28 ms. The 120 affected variants, five source pairs and 1,551 disallowed forward combinations yielded no incorrect match; two unrelated/logo negatives remained unknown. No OCR, external requests, or repeated image reads. These measurements are known-source retrieval/draft assembly only.

### Current 219-page accepted increment and split-raster photographs
Seven more independently accepted pages supply 58 source-only concepts (1,755 across 219 accepted pages and 46 manuals). Four exact restored source/target records from the independently reviewed translator material were selected by edition/page/capture/before/after hash. The corrected local output records for the other three pages have the same native original lines; their reviewed target bodies are reused instead of stale base text. This does not claim deployment of the translator's pending version. TEL Unity DRM page 3 is text-only in the retained original-photo inventory; no photo is invented.

Twelve original raster owners reuse existing original-object proof and source PNGs from the four independently reviewed pages; nine other original objects were extracted only from two newly accepted pages. AMAT Centura's slit-valve photos on Fo04 pp7–8 are not independent PDF raster objects: each photo is divided into six contiguous original image strips. Exact source owner geometry and native strip content permit reconstructing the complete original photographic content, not a full document page or a guessed scene. No gap is filled and the label group is bound to independently accepted historical source/target custody and semantic evidence. The two photos have independently sourced before/after captions across pages; the relation explicitly retains both source pages in notes, catalog and stable disable key. This is a source-position reconstruction, not a pixel-equality condition on translated output.

The latest increment adds 23 single-photo contexts and five documented source pairs. The actual 23 affected-image editor import produced 23 new source contexts, five documented adjacent pairs and 17 unrelated adjacent combinations held; 221 ms and repeat 22 ms, zero OCR, external requests or repeated image reads. 69/69 affected transformations and 5/5 documented pairs, zero mistaken forward matches in 501 negative pair combinations, and all 13 separate source strip/logo negatives remained unknown. Actual Chromium shared catalog verified cross-page 7/8 provenance and individual disable/restore; CI regression includes the same public source catalog flow. Totals: 326 photo relationships across 38 documents/129 source pages, 237 source image identities and 12 aliases.
