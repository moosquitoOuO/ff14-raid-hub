# 更新固定團相簿
只有首頁與 `/gallery` 顯示相簿；照片由 `src/data/gallery.ts` 的 `galleryPhotos` 統一管理。
不要將私人原始 PNG、帳號資料或含私人資訊的 metadata 加進 Git。

1. 先確認團員同意公開照片，保留原圖完整構圖與遊戲版權浮水印。檢查沒有不宜公開的個資或私人聊天。
2. 為新照片選未使用的固定 ID（例：`memory-11`）；不要重新編號現有照片。可用 `sha256sum 原圖.png` 比對私人來源檔是否重複。
3. 使用 Python 3 + Pillow（僅維護時需要，網站沒有新增執行依賴）從專案根目錄執行以下指令。只輸出 WebP；保持原圖尺寸、比例，不裁切；不複製 EXIF。

```sh
python - "原圖.png" memory-11 <<'PY'
import sys
from pathlib import Path
from PIL import Image, ImageOps
src, ident = sys.argv[1:]
im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
width, height = im.size
for variant, cap, quality in [("full", max(im.size), 88), ("display", 1120, 83), ("thumb", 480, 82)]:
    target = Path("public/gallery") / f"{ident}-{variant}.webp"
    if target.exists():
        raise FileExistsError(target)
    img = im.copy()
    img.thumbnail((cap, cap), Image.Resampling.LANCZOS)
    img.save(target, "WEBP", quality=quality, method=6)
print(f"{{ id: '{ident}', width: {width}, height: {height}, color: [75, 170, 220] }},")
PY
```

4. 把指令輸出的項目加入 `galleryPhotos`；`color` 調成照片主氛圍的 RGB 色調 (0–255)。陣列順序就是相簿與輪播順序。照片無需另外改 UI 或網站路由。
5. 執行 `npm run build && npm run check && npm run check:gallery`；檢查圖像與手機版。若移除照片，移除 manifest 記錄與對應的三個 WebP（若已公開過，Git 歷史可能仍保有先前版本）。

## 首頁分享縮圖

`public/social-preview.jpg` 是首頁連結分享用的 1200×630 JPEG，取自已公開的 `memory-07-full.webp` 合照及現有 `favicon.svg` 羅盤團徽，並非新生成角色圖。若將來更換相簿主圖，先確認公開同意，再更新 `scripts/generate-social-preview.mjs` 所用照片與相符的 `index.html` 分享圖片替代文字。

本機已有 Chromium、Noto Sans CJK TC 字型及專案開發依賴時，可執行 `CHROME_PATH=<Chromium 執行檔> node scripts/generate-social-preview.mjs`。變更後以 `GITHUB_ACTIONS=1 npm run build` 建置、啟動預覽伺服器，再用 `PREVIEW_URL=http://127.0.0.1:4173/ff14-raid-hub/ node scripts/check-social-preview.mjs` 檢查原始 HTML、HTTPS 正規網址、JPEG 尺寸與伺服器回應。已被社群平台擷取的舊縮圖可能仍受平台快取影響。
