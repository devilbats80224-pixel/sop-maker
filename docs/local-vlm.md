# 本機視覺模型核對（選用）
本功能是獨立的相鄰兩張圖語意核對，不取代原本 OCR、排版、離線編輯與所有匯出格式。VLM 可提出尚未定位的原圖觀察；只有既有 OCR/畫面差異證實的候選、具目前原始圖 SHA 與獨立位置證據，才可由使用者明確選擇加入可編輯註解。未核對的模型觀察不可當作 SOP 安全指令。

## 目前可測試的本機 provider
使用一般 Node.js 與已安裝、已核對的 llama-mtmd-cli；不是指定某台 Mac，也不包入模型。需要官方 Qwen3-VL-4B-Instruct-GGUF 精確 revision 1cd86afb9a95c410a6038ab3b40d8b578c892266、相符的量化模型和投影檔，以及先前已核對的本機模型 receipt。模型配置資料夾和 CLI 可從所在裝置指定；不包含任何私人路徑或原始畫面。

維護人員啟動：`node scripts/local-vlm-server.cjs --model-dir <已核對模型資料夾> --cli <本機 llama-mtmd-cli 絕對路徑> --port 8765`。本機瀏覽器開啟 http://127.0.0.1:8765/ 。原網站和本機版瀏覽器儲存依來源隔離，可透過現有 JSON 備份搬移原始資料；不會自動傳送。選擇一張圖及下一張，按「本機 AI 核對下一張」。模型每次只啟動一個程序，完成、取消、逾時或記憶體壓力過高後卸載；暫存的兩張圖會刪除。模型服務不會常駐。網址只能從正確的 loopback 同源存取，不開 CORS、LAN、公開 API。

## 其他裝置與可擴充 provider
靜態網頁仍可即開即用、離線 OCR 與匯出。WebGPU 能力檢查不等同模型合格；目前沒有經實測通過的瀏覽器內 VLM，不會假稱已啟用，也不自動載入大模型。未來在設備資源足夠時，可用已獨立通過影像語意、延遲、記憶體與安全測試的 Transformers.js/ONNX 瀏覽器 provider；低資源設備也可明確選用已授權的私有 inference host。provider 介面與 SOP 編輯器分離，尚未實作遠端主機接線，不會自動跨網路傳圖。不使用 OCR 冒充 VLM。

## 共用私有 AI 主機（客戶端接線候選）

靜態頁支援明確連接已授權的 HTTPS 主機，不需安裝模型到每台電腦。網頁會先探測裝置 WebGPU（不表示模型合格）；目前不自動下載未驗模型。私有網址須為 `https://<自有私有主機>/sop-vlm/v1`，連線授權只在目前網頁記憶體中，不寫入備份、瀏覽器儲存或網址。每組圖片須再次確認主機名稱及傳送兩張圖；未確認不送任何影像。

主機接線契約（尚未部署）：
- `GET /sop-vlm/v1/status`：HTTPS 認證成功後才回覆 `{"protocol":"sop-vlm-pair-v1","ready":true,"qualified":true}`；可附 `maxPairSeconds`（10–480 秒，省略為90秒），讓網頁能有限等待並取消，不代表速度達標。此請求無圖片。主機必須實際合格且可用才回覆 true。
- `POST /sop-vlm/v1/compare`：同一授權下僅兩張原圖、SHA 與現有位置證據，回傳既定 `selected`、`observation`。
- 主機需獨立實作實際鑑權、明確可信來源 CORS、大小/併發/速率/時限、取消、暫存清除、不記錄模型輸入與圖片，HTTPS 由正式私有網路或具授權入口處理。禁止公開未驗證 API、任意 CORS、向第三方轉傳圖片、將 token 放入網頁或 Git。瀏覽器禁止重導、拒絕非 HTTPS 或含憑證／查詢字串的網址。
- 若無已授權的可用主機，網頁仍可離線編輯、匯出；不聲稱 OCR 是 VLM。此 PR 的瀏覽器使用明確 mock 測試協議及授權行為，不代表 AI 真模型、A1 服務、正式跨裝置網路路徑已驗收。

### 私有主機接線器

`scripts/shared-vlm-adapter.cjs` 提供上述協定的 Node.js loopback adapter（只綁 127.0.0.1，不開 LAN 或公開監聽）。推論請求只可送往所在主機上的 127.0.0.1 llama-server；原圖 SHA、數量、格式、位元組大小及候選座標均先核對，固定最多兩圖／12候選，僅一個推論、短間隔限速、10–480 秒硬時限、回應限制，不落地照片或記錄憑證／模型輸入。只有明確合格的來源頁 `https://devilbats80224-pixel.github.io` 符合 CORS（同一 origin 的其他路徑仍須獨立有效 token）；無有效 Bearer 一律拒絕。真 HTTPS 私有入口應由獨立已授權網路配置接入 loopback，禁止直接公開 llama-server 或 adapter。

維護者需指定 `SOP_VLM_TOKEN_FILE`（repo 外且檔案權限僅擁有者、隨機高熵 token）、`SOP_VLM_BACKEND`（精確 loopback llama-server origin，例如 http://127.0.0.1:8080）、`SOP_VLM_MODEL`（已驗模型 alias）、可選 `SOP_VLM_ADAPTER_PORT`（預設8766）、`SOP_VLM_MAX_PAIR_SECONDS`（預設480）。執行 `node scripts/shared-vlm-adapter.cjs`；只有確實經同一模型、推論 API、實際語意及安全性驗收後，才可在私有部署設定 `SOP_VLM_QUALIFIED=true`。未合格預設禁止推論。測試只啟動隔離 loopback deterministic mock，未啟動真模型或對外發佈服務，未證明 A1 效能或 JSON schema 相容性。生產安裝需另驗 TLS、私有入口認證、來源模型確切 pin、前置反代不記錄請求體或 token、實際取消能中止 backend 推論、並行上限與低資源實測。
