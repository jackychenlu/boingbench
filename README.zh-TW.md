<div align="center">

<h1>boingbench 手感調校台 🦘</h1>

<p align="center">
  <img src="https://img.shields.io/badge/%E5%8F%AF%E4%BB%A5%E5%8C%AF%E5%87%BA%E5%88%B0-Phaser%20%C2%B7%20Godot%20%C2%B7%20Unity-d81e4a?style=for-the-badge" alt="可以匯出到: Phaser · Godot · Unity">
  <img src="https://img.shields.io/badge/%E7%B6%B2%E9%A0%81-%E4%B8%80%E5%80%8B%20HTML%20%E6%AA%94-ffb000?style=for-the-badge" alt="網頁: 一個 HTML 檔">
  <img src="https://img.shields.io/badge/node-22%2B-339933?style=for-the-badge" alt="node: 22+">
  <img src="https://img.shields.io/badge/%E6%8E%88%E6%AC%8A-MIT-2b1038?style=for-the-badge" alt="授權: MIT">
</p>

<h3><a href="README.md">English</a> | 繁體中文</h3>

把跳躍調到<b>順手</b>，再把程式碼帶去 Phaser、Godot 或 Unity。

<br>

![粉紅色橡皮擦沿著虛線跳過去，再敲碎一個木箱](docs/bench.gif)

</div>

你一邊拉滑桿，角色一邊跳、一邊敲箱子。虛線會先畫出下一跳的路線。調到順手，就複製兩個檔案帶走。

> [!WARNING]
> 在 Chromium 158 裡，角色後面的場景會變成**全黑**，看不到天空、地板和虛線。詳情見[已知問題](#已知問題-)。

## 功能特色 🎯

- [x] **邊玩邊調**，下一跳就用新的設定
- [x] **虛線**先畫出下一跳會到哪裡
- [x] **五組預設**可以當起點：俐落、輕飄、沉重、彈彈、精準
- [x] **A 和 B 對照**，邊玩邊按一個鍵就能切換
- [x] **用連結分享手感**，所有設定都縮在網址後面的一小串代碼裡
- [x] **每種引擎兩個檔案**，程式碼是你的，沒有條件
- [x] **更新率不影響跳躍**，和真正的 Phaser、Godot 比對過

| 分類 | 可以調什麼 |
| :-- | :-- |
| 跳躍 | 高度、多久到頂、落下加重、放開就收、離地還能跳、提早按也算、落下極速 |
| 跑步 | 跑速、多久跑到全速、多久煞住、空中能轉多少 |
| 壓縮回彈 | 起跳拉長、落地壓扁、回彈的速度和多快停下 |
| 震動 | 晃多遠、歪多少、晃多快、晃多久 |
| 頓幀 | 停多久、停的時候多慢、多久恢復 |

![遊戲旁邊的面板：預設、A 和 B 的切換，以及滑桿](docs/sliders-zh.png)

想比較兩種手感就按 **B**，它會先複製一份。改完之後，邊玩邊按 **C** 就能在 A 和 B 之間切換。

## 環境需求 📦

| 需要 | 用途 |
| :-- | :-- |
| Node 22 以上 | 建置網頁 |
| Phaser 3 或 4、Godot 4、Unity 2021.2 以上 | 使用匯出的檔案 |
| .NET 10 SDK 和 Godot 4 | 只有跨語言比對的測試會用到 |

## 快速開始 🚀

```sh
git clone https://github.com/jackychenlu/boingbench.git
cd boingbench
npm install
npm run dev
```

`npm run build` 會產生 `dist/index.html`，整個工具就這一個檔案。只有網頁字型來自外部，載不到也能用。

## 運作方式 🧭

```mermaid
flowchart LR
    S["滑桿"] --> N["你的數值"]
    N --> B["boing.js<br>計算"]
    B --> P["你在玩的網頁"]
    N --> X{"匯出"}
    X --> J["Phaser<br>boing.js + player.js"]
    X --> G["Godot<br>boing.gd + player.gd"]
    X --> U["Unity<br>Boing.cs + BoingPlayer.cs"]
```

網頁跑的就是你匯出的那份 `boing.js`，沒有另一套可能對不上的算法。

## 你會拿到什麼 📤

每種引擎各兩個檔案。一個放計算和你的數值，另一個負責接上引擎，接法寫在檔案開頭。

| 引擎 | 計算 | 接線 |
| :-- | :-- | :-- |
| Phaser 3 和 4，Arcade Physics | `boing.js` | `player.js` |
| Godot 4 | `boing.gd` | `player.gd` |
| Unity 2021.2 以上，2D | `Boing.cs` | `BoingPlayer.cs` |

匯出的程式碼是你的，用在哪裡都可以，不用註明出處。

## 進了引擎，手感一樣嗎？ ✅

這個專案就是為了這件事，所以把驗證過和沒驗證過的都列出來。

| | 測試驗證過 | 還沒驗證 |
| :-- | :-- | :-- |
| Phaser | 兩個檔案都在真正的 Phaser 3.90 和 4.3 裡跑過（不開視窗），每秒 60 和 30 幀都試了。位置、起步、壓扁、震動和遊戲速度，每一步都和網頁相同。 | 在螢幕上看起來的樣子。 |
| Godot | 兩個檔案都在真正的 Godot 4.8 裡用它自己的物理跑過（不開視窗），每秒 50、60、144 步都試了。跳躍路線和網頁差不到 0.003 格，壓扁、震動和遊戲速度也相同。 | 在螢幕上看起來的樣子，以及更舊的 Godot 4 版本。 |
| Unity | `Boing.cs` 以 C# 9 編譯、在 .NET 10 上跑過，結果和網頁相同。`BoingPlayer.cs` 能搭配仿造的 Unity 類別編譯，移動也正確。 | 在 Unity 裡的一切，包括它怎麼發現撞到牆。 |

**目前還沒有人親手試玩過。** 上面比對的都是數值。觸控按鈕，還有 5 組預設玩起來順不順手，都還沒有人確認過。為了拍上面的面板，在 Chromium 158 打開過網頁，[場景全黑](#已知問題-)就是這樣發現的。

比對的方式是讓每種語言重播同一串按鍵：20 組設定，包含每支滑桿的兩端，每秒 50、60、144 步和不固定的步長都跑。容許的誤差是 0.002 格，數字大的時候是 0.2%。

靠兩個做法做到：

- **更新率不影響結果。** 一般每步累加重力的寫法，每秒 50 步和 60 步跳出來的高度不同。這裡每一步都直接算出準確位置，設定 3.2 格，到哪裡都是 3.2 格。
- **網頁沒有自己的一套算法。** 它跑的就是你匯出的那份 `boing.js`。

如果進了你的引擎感覺不一樣，請開 issue，附上設定代碼。

## 使用前要知道 💡

- Godot 會讓角色和地板保持一點點距離，所以落地可能早一步或晚一步才算，走出平台邊緣也可能晚一步。
- 還沒有「跑步」這組設定時的舊連結照樣能開，角色一樣是立刻起步、立刻停下。
- 以前匯出過的話，請兩個檔案一起換新：`player` 現在會問 `boing` 要跑多遠。
- 虛線會從你現在的速度算起，所以助跑時會越來越長。
- 只有角色和鏡頭會跟著頓幀。其他也要停住的東西，請把速度乘上 `timeScale`。
- 碰撞由你的引擎處理，所以斜坡、邊角和會動的平台可能不一樣。
- 畫面震動會讓一些人不舒服。請讓玩家能關掉，例如把震動的距離和傾斜設成 0。系統設定了減少動態效果的人，打開這個網頁時震動預設是關的。

## 已知問題 🐞

**場景全黑。** 網頁向 CSS 拿顏色，再交給 canvas 畫。這些顏色用 `light-dark()` 寫，而 Linux 上 Chromium 158 的 canvas 不接受這種寫法，所以天空、地板和虛線都是黑的。角色、滑桿和匯出的檔案不受影響。其他瀏覽器還沒看過。

## 常見問題 🤔

### ❓ 進了引擎感覺不一樣

以前匯出過的話，先把兩個檔案一起換新，再看[使用前要知道](#使用前要知道-)。還是不對的話請開 issue，附上設定代碼。

### ❓ 有玩家覺得震動讓人不舒服

請讓玩家能關掉，例如把震動的距離和傾斜設成 0。

### ❓ 斜坡和會動的平台不一樣

碰撞由你的引擎處理，不在匯出的檔案裡。

## 開發 🛠️

```sh
npm test
```

跨語言比對需要 .NET 10 SDK 和 Godot 4，沒裝的會跳過，結果裡會寫明。如果路徑裡找不到 `godot`，請設定 `GODOT=/path/to/godot`。網頁測試在 jsdom 裡跑，它沒有版面，所以不會檢查畫面好不好看。

## 類似的工具 🧰

- [GMTK Platformer Toolkit](https://gmtk.itch.io/platformer-toolkit)：教你跳躍是怎麼做出來的，移動的設定多很多。
- [hitfeel](https://github.com/villager-dusk/hitfeel)：調出拳的頓幀、震動和火花，也能匯出程式碼。
- [Juicee](https://github.com/Kelpekk/Juicee)：給 Godot 4 用的大型特效套件。

## 出處與授權 📝

程式和所有圖案都是原創。網頁從 Google Fonts 載入 [Rubik](https://fonts.google.com/specimen/Rubik) 和 [Noto Sans TC](https://fonts.google.com/noto/specimen/Noto+Sans+TC)，兩者都採用 SIL Open Font License。

工具本身採用 MIT 授權，匯出的檔案沒有任何使用條件。
