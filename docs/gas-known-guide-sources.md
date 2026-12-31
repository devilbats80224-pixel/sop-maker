# 氣體偵測器現行官方操作已核關聯

本資料僅是原始操作截圖SHA、來源位置與既有已核操作說明索引，不是整份手冊或重新嵌入全部48張圖。正式來源 `devilbats80224-pixel/gas-detector-app` commit `e0181c8ea86843e2b9351c87d8a6dad49c056cfa`，以 `site/sop/assets/context-desktop.json` / `context-mobile.json` 的實際控制範圍和原圖 SHA，以及 `checks/published-lookup-guide.mjs` / `checks/guide-progression.mjs` 真操作順序對照。

13 組來源可直接比對：8個電腦版和5個手機版，包括氣體查詢、其他可量測氣體、展開資料總覽、查詢管理、總覽新增、欄位背景色、套用色彩後結果、備份匯入後原文及樣式恢復。手機版原始收錄畫面缺少某些操作前後圖，故不強行加入對應關係。

已知原圖→來源動作說明（不重新OCR/VLM），其他順序或新圖→只供參考；實際截圖若中間還有不同操作，不因來源相同就強認相鄰關係。單純捲動、選項展示、無結果圖的能力介紹，不當成已執行或儲存的操作。

只在CI所需 fixture 保留四個來源圖（其中一張沿用既有原圖）；來源原圖及完整圖組其餘由正式來源維持。`tests/gas-known-guide-browser.cjs` 真實操作 Maker 封裝，驗兩個已核前後關係和一個無直接關係，0 OCR / VLM / 外部影像請求，且再產生不重跑。
