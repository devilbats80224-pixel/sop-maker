# 已有 SOP 原始畫面關聯重用

使用已公開並經過實際操作核對的原始截圖，而非重新辨識或把畫面上的文字當作動作。便攜關聯檔 `sop-exact-guide-action-reference-v1` 包含既有指南的正式 Git commit、指南 HTML SHA、實際操作證據 receipt SHA、前／後原始截圖 SHA-256 與尺寸、原圖上已核對的控制項座標、用途說明及實際可見結果。儲存的是來源關聯及文字，不是原始截圖。每個關聯只對同一順序的兩張完全相符原圖且尺寸一致的紀錄有位置證據；即使圖像看起來很相似或同一張圖配不同後續畫面，不能當成已證明同樣的操作。

使用者可從現有的一個來源關聯匯入入口載入資料，也可直接重用套件初始的 3 組既有公開 SOP 關聯，無須再下載原始圖、重新 OCR 或啟動 VLM。匯入及文件備份保留原有資料；同原圖關聯有衝突時不覆寫。匯入的 reviewed 標記由提供來源負責，不是第三方簽章；應核對原正式指南。已有關聯會提供可編輯操作及結果、原圖座標的註解選擇，僅使用者明確選擇才加入，安全空白處放置紅字。若只一張原圖相符而另一張不同，僅顯示可選的舊 SOP 文字參考（同既有私有 VLM 來源脈絡契約），新圖不能沿用舊位置或猜執行結果；完全陌生畫面仍走獨立畫面證據或視覺 AI，未驗證就不自動新增。

## First actual reference cohort

| Published guide | Exact source commit | Actual evidence | Known action and result |
|---|---|---|---|
| F20 emergency information app | 17b7fec92848cddb5f302d989693e69ff539a239 | actual native HTML chooser and loaded filename receipt | select HTML and open to load a tab source; confirm uploaded name, save still required |
| Photo cutout composer | 067191ef19e00214151020b023eb73fe6e0be980 | actual native background/foreground picker result receipt | confirm background loaded, choose foreground, confirm loaded; does not establish cutout complete |
| Radiation armband app | b8ec72f004b1a22fca1640743e8ae1ef9509b143 | actual native public empty roster chooser receipt | locate roster, confirm selected Excel, then open; selected filename is not proof of imported people |

Exact raw original bytes from each published guide were independently checked against its already existing receipt. First candidate generic UI path did not confirm any of these transitions (4.884 / 11.622 / 10.045 seconds, two OCRs per pair, no fabricated marks). The exact reviewed reuse path produced both action/result and 3+2+3 source-backed editable marks in 55.82 / 56.55 / 59.80 ms, zero OCR or VLM and no external requests. All eight labels had safe adjacent placement after explicit selection. These are known-source reuse measurements, not fresh unseen UI generalization or production latency guarantees. Other guide records can be added through the same source contract after actual original-frame and transition proof; no automatic claim that every existing guide of the 12 sites has been indexed.

Full twelve-site inventory inspected published HTML and existing source receipts, without recapturing unchanged guides. New defects addressed separately in the owning guide projects. Equipment photo knowledge uses separate scoped source/manual reference data; no invented action is approved by visual resemblance.
