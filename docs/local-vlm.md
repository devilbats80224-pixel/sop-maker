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

### 高可信 UI 優先，視覺語意模型處理真正不明之處

「核對下一張」先重用同一原圖 OCR、來源局部讀取與前後畫面差異。只有同尺寸畫面、至少三個穩定原字錨、獨立物理欄位／控制位置、唯一候選、真正新出現的結果像素、以及原圖 SHA 全部吻合時，才用可編輯的快速草稿。格式為操作、目的與實際可見結果；未讀清的專有值不寫入指令，也不將可見結果誤認為已確認按下某顆按鈕。按鍵名稱不清楚時明確提示核對。無此證據、檔案選取畫面不明、實物照片等仍走 VLM；若未連接模型主機，明確告知未完成語意核對，不用 OCR 冒充。需要深入仍可主動選用模型；照片不會自動跨網路傳送。

同 SHA 局部字辨識只針對實際變化、有物理欄位輪廓的區域。英數小字採保留原灰階、單行字元辨識，而非重跑全圖或用答案字串替代；低信心原 OCR 留作核對。真設備照片沒有可靠 UI 證據則必須使用 VLM。lookupApprovedRelations 接受已有來源 SHA、頁碼、確切設備機型／版本且 verification=reviewed 的術語記錄，只回傳實際出現詞的限定來源；不同機型、版本、未核稿不會進入關聯。尚未連接全部手冊，亦不以參考手冊臆測照片中未出現的步驟、零件規格、扭力或安全動作。

實際來源測試包含公開施工報表匯入/篩選/取消、公開 HNO3 查詢前後、真原生選取器與另一未見的 SOP Maker 編輯畫面。後兩類若證據不足須停在 VLM，不聲稱成功。原廠設備對照照片另以私有測試檔提供，不進公開產品或測試程式庫。實際 VLM 與來源語意、跨設備泛化都尚未合格，快速 UI 不是所有照片的通解。

### 已知原廠照片的來源關聯與新照片的相似參考

原廠圖片關聯可直接匯入本機手冊並納入 JSON 完整備份，匯入只新增不覆寫衝突資料。原圖完全符合已核對來源且前後圖號順序吻合，才提供原廠原文、原廠圖說與可編輯中文來源說明；若中文未核准，明列建議譯文。原廠方法與照片可見的狀態分開，兩張照片無法證明中間實際動作，不自動建立紅框、動作或設備參數。使用者明確按「加入步驟說明」才附加到原有說明，HTML/PDF/Office/MD 使用原有 note 匯出路徑。設備照片若不是相同已知原圖，不會自動套用任何步驟。

相似搜尋是純本機、非生成式的輕量特徵。參考 ImageHash 的公開 dHash 水平/垂直亮度鄰接與顏色分布概念，使用自行實作的 128-bit 鄰接差異摘要、64格色彩直方圖、4×4色彩空間網格和長寬比；不複製原程式、不載模型、不跑 OCR、不對外傳圖。參考：github.com/JohannesBuchner/imagehash/blob/master/imagehash/__init__.py（BSD-2-Clause）；OpenCV ORB 原始碼亦研究過，但未導入額外 OpenCV 依賴。這不是物件辨識或姿態比對；新照片輸出只列相似來源，無方法與幾何權限，即使重編同圖高分、原圖順序反轉或不同來源碰撞，也不升級為完全符合。來源參考可由使用者主動選取，隨後若明確同意私有 VLM 傳送目前兩張圖及該段參考，模型只用它理解名稱與背景，不得當成現場步驟已完成的證據。VLM 答案仍待核對，不能自動套用。

維護端可使用 node scripts/build-photo-reference-index.cjs <已核對來源manifest.json> <新index.json>，沿用已存在 Playwright 瀏覽器；只讀明列來源原圖、驗每個 SHA、同原圖特徵只計算一次，輸出 compact JSON 不含原始圖片。來源 manifest schema=sop-photo-reference-source-v1，records 每項含 sourceId/sourceSHA/page/step/verification=manufacturer-source-reviewed/sourceAction/suggestedActionZh/translationVerification（suggested 或 reviewed）；before/after 各含相對 path、assetSHA、figure、sourceCaption。僅由現行已核對來源清單建立，不下載/重OCR全部手冊，也不把未完成譯稿當核准資料。匯入檔的核對宣告需要維護者來源驗證；本功能不提供外部簽章或未見照片的設備身份驗證。

原廠兩張真圖的私有 QA 證據沒有進 repo。正式 CI 只用既有公版 SOP Maker 自身操作圖驗證實際相同資料契約、原圖保留、可編輯來源說明、匯出與備份、不啟動 OCR/VLM；真新照片、設備模型和 A1 私有推論品質仍需另驗。圖像來源匹配可直接重用，未知照片的語意模型仍未合格，不能把相似搜尋冒充自動看懂。
