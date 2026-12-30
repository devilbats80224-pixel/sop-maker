# 共用詞庫與操作草稿

來源：公開翻譯專案 `devilbats80224-pixel/offline-manual-translator` 主分支 `7735b6bbf49f2532a873618bc376fa68ea3c55d2` 的 `src/publisher-equipment-ui-relations.mjs`。此處只採用已存在的精確一般UI標籤 Accept、Apply、Exit、Add、Next、New、Copy、Specify、Main Menu、Utilities；無任何原始手冊句子或設備作業順序。通用 Open、Save 等基礎UI中文是 SOP 製作工具自身詞條，不冒稱翻譯專案已逐項核准。

同一公開版本的 `docs/approved-terminology.json` 採用 schema `semiconductor-terminology-v1`，含 8 個 explicitlyApproved 與 77 個 existingReviewedOperational 術語。可將公開詞庫檔匯入本機 SOP 製作器；其中帶半導體範圍的詞條保留 scope 並作為候選（選中的實際控制未提供製程／機型時不自動套用）。例如 Chamber 有多個適用範圍及不同譯法，沒有明確唯一對應時不猜。使用者可匯入自己的獨立 `英文 = 中文` 詞表，明確當成本機 UI 標籤；精確匹配，不覆蓋既有手動草稿。原印英文標籤始終保留，方便找控制。

全套翻譯文件備份包含私人文稿、限定原稿修正與上下文，不作為通用詞庫匯入；SOP 工具不讀翻譯網站的本機資料庫、帳號或私人記憶。詞庫留在使用者目前的本機資料，匯出 SOP 只包含本手冊實際使用的說明，不包含未使用的詞庫。
