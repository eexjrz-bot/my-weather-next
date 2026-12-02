# 天気予報アプリ（Next.js）

都市名で検索するか「現在地」ボタンを押すと、気温・天気・湿度・降水確率を表示します。
カレンダーで日付をえらぶと、その日の予報に切り替わります（今日〜5日先まで）。

## 使っている API

- OpenWeatherMap の無料プラン
  - Current Weather（`/data/2.5/weather`）… 今日の「いまの天気」
  - 5 day / 3 hour Forecast（`/data/2.5/forecast`）… 5日先までの予報と降水確率
  - Geocoding（`/geo/1.0/direct`）… 都市名を緯度・経度に変えるため（「東京」のような日本語でも探せるようにする）
- One Call API 3.0 は使っていません

## API キーの守り方

- キーは `.env.local` の `OPENWEATHER_API_KEY` に入れます。コードには書きません
- OpenWeatherMap へのアクセスは、サーバー側の Route Handler（`src/app/api/weather/route.ts`）だけで行います
- ブラウザは自分のサーバーの `/api/weather` を呼ぶだけなので、キーはブラウザに見えません（`NEXT_PUBLIC_` は付けません）
- `.env.local` は Git に入りません。ひな形として `.env.example` を入れています

## 手元で動かす

```bash
cp .env.example .env.local   # 作ったあと、.env.local を開いて = のあとに自分のキーを入れる
npm install
npm run dev
```

ブラウザで http://localhost:3000 を開きます。

> 作ったばかりの OpenWeatherMap のキーは、使えるようになるまで数時間かかることがあります。

## Vercel で公開する

1. GitHub にリポジトリを作って push する
2. Vercel で「Add New → Project」からそのリポジトリを読みこむ
3. 「Environment Variables」に `OPENWEATHER_API_KEY` と自分のキーを入れて「Deploy」
4. あとからキーを変えたときは、Vercel の「Settings → Environment Variables」を直して、もう一度デプロイ（Redeploy）する

## ファイル構成

| ファイル | 役わり |
| --- | --- |
| `src/app/page.tsx` | 画面（検索・現在地ボタン・カレンダー・天気の表示） |
| `src/app/api/weather/route.ts` | サーバー側で OpenWeatherMap を呼び、1日ずつにまとめて返す |
| `src/components/WeatherCard.tsx` | えらんだ日の天気カード |
| `src/components/Calendar.tsx` | 日付をえらぶカレンダー |
| `src/lib/weather.ts` | 型と、天気コード → 日本語・アイコン・色の対応表 |
