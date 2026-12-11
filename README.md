# ぼくらのゲレンデ地図

友だち同士で、行ったスキー場の感想や写真をシェアする小さな SNS です。お金は一切かかりません。

- **画面**：GitHub Pages（ファイルを無料で公開してくれる場所）
- **ログイン・データ・写真**：Supabase（データベースなどを無料で貸してくれるサービス）
- **止まらない仕組み**：GitHub Actions（決まった時間に自動で動く仕組み）が3日ごとに Supabase に軽くアクセスします

> [!WARNING]
> **パスワードや秘密のキーは、チャット・メール・コードに絶対に貼らないでください。**
> コード（config.js）に書いてよいのは **Project URL** と **公開用キー（Publishable key / anon key）** の2つだけです。
> **service_role キー（Secret key）** は、このアプリでは一度も使いません。どこにも書かないでください。

---

## ファイルの一覧

| ファイル | 役割 |
| --- | --- |
| `index.html` / `style.css` / `app.js` | アプリの画面と動き |
| `config.js` | Supabase の URL と公開用キーを書くところ（手順 4） |
| `setup.sql` | Supabase に貼って実行する、表とアクセスのルール（手順 3） |
| `terms.html` / `privacy.html` | 利用規約とプライバシーポリシー |
| `.github/workflows/keep-alive.yml` | 3日ごとに Supabase に軽くアクセスする設定 |
| `japan.json` / `icon.svg` / `vendor/` | 日本地図のデータ、アイコン、Supabase に接続するためのプログラム |

---

## 手順 1：GitHub のアカウントを作る

1. https://github.com を開き、右上の **Sign up** を押す
2. メールアドレス、パスワード、ユーザー名を入れて登録する
   - ユーザー名は公開する URL に入ります（例：`taro-ski` → `https://taro-ski.github.io/...`）

## 手順 2：Supabase のプロジェクトを作る

1. https://supabase.com を開き、**Start your project** を押して、GitHub のアカウントでログインする
2. **New project** を押す
3. 次のように入れて **Create new project** を押す
   - **Name**：`bokura-gelande`
   - **Database Password**：**Generate a password** を押す（このパスワードはこのアプリでは使いません。誰にも教えないでください）
   - **Region**：**Northeast Asia (Tokyo)**
   - **Plan**：**Free**
4. 数分待つと、プロジェクトの画面になります
5. 左のメニューの **Authentication** を押し、**Sign In / Providers**（または **Providers**）を開く
6. **Email** の設定を次のようにして **Save** を押す
   - **Allow new users to sign up**：オン
   - **Enable Email provider**：オン
   - **Confirm email**：**オフ**（← 大事。メールアドレスを使わないので、オフにしないと登録できません）

> 画面の名前は、Supabase の更新で少し変わることがあります。見つからないときは、近い名前のところを探してください。

## 手順 3：SQL を実行する（表とルールを作る）

1. パソコンで `setup.sql` をメモ帳などで開く
2. 一番下の `'ここに招待コードを書く'` を、自分で決めた合言葉に書き換える（例：`'hakuba-2026'`。4文字以上）
   - 招待コードは、友だちに教える合言葉です。**パスワードとは別のもの**にしてください
3. `setup.sql` の中身を全部コピーする
4. Supabase の左のメニューの **SQL Editor** を押す
5. 空の欄に貼り付けて、右下の **Run** を押す
6. 下に **Success. No rows returned** と出たら成功です
   - 「destructive operation（壊す操作）」の確認が出たら、**Run this query** を押してください。古いルールを消して作り直すための確認で、データは消えません

> この SQL は何度実行しても大丈夫です。2回目以降は招待コードは変わりません（招待コードはアプリの設定画面から変えられます）。

## 手順 4：config.js に URL と公開用キーを入れる

1. Supabase の左下の **Project Settings**（歯車）を押す
2. **Data API**（または **API**）を開き、**Project URL**（`https://〇〇〇.supabase.co`）をコピーする
3. **API Keys** を開き、**Publishable key**（`sb_publishable_…` で始まる）をコピーする
   - 見つからないときは、**Legacy API Keys** タブの **anon public**（`eyJ…` で始まる）でもかまいません
   - **Secret key / service_role は絶対にコピーしないでください**
4. `config.js` をメモ帳で開き、次の2行を書き換えて保存する

   ```js
   SUPABASE_URL: 'https://〇〇〇.supabase.co',
   SUPABASE_KEY: 'sb_publishable_〇〇〇',
   ```

## 手順 5：GitHub にリポジトリ（ファイル置き場）を作ってアップロードする

1. GitHub の右上の **＋** → **New repository** を押す
2. 次のように入れて **Create repository** を押す
   - **Repository name**：`bokura-gelande`
   - **Public** を選ぶ（無料で公開するために必要です。コードは誰でも見られますが、秘密の情報は入っていません）
   - **Add a README file** などのチェックは**付けない**
3. 出てきた画面の **uploading an existing file** というリンクを押す
4. `bokura-gelande` フォルダの**中身**（`index.html`、`app.js`、`vendor` フォルダなど）をまとめてドラッグして入れる
5. 下の **Commit changes** を押す
6. keep-alive の設定ファイルを作る（`.github` は隠しフォルダなので、手で作るのが確実です）
   1. リポジトリの画面で **Add file** → **Create new file** を押す
   2. 名前の欄に `.github/workflows/keep-alive.yml` と入れる（`/` を打つとフォルダになります）
   3. パソコンの `.github/workflows/keep-alive.yml` の中身を全部コピーして貼り付ける
   4. **Commit changes...** → **Commit changes** を押す

## 手順 6：GitHub Pages で公開する

1. リポジトリの上のメニューの **Settings** を押す
2. 左のメニューの **Pages** を押す
3. **Build and deployment** の **Source** を **Deploy from a branch** にする
4. **Branch** を **main**、フォルダを **/ (root)** にして **Save** を押す
5. 1〜2分待って、ページを再読み込みすると、上に **Your site is live at https://（ユーザー名）.github.io/bokura-gelande/** と出ます。これがアプリの URL です

## 手順 7：keep-alive（止まらない仕組み）の値を入れる

1. リポジトリの **Settings** → 左の **Secrets and variables** → **Actions** を押す
2. **New repository secret** を押して、次の2つを1つずつ登録する

   | Name | Secret（値） |
   | --- | --- |
   | `SUPABASE_URL` | 手順 4 の Project URL |
   | `SUPABASE_ANON_KEY` | 手順 4 の公開用キー |

3. 動くか試す：上のメニューの **Actions** → 左の **keep-alive** → 右の **Run workflow** → 緑の **Run workflow** を押す
4. 少し待って、緑のチェック ✅ が付けば成功です（赤い ✕ のときは、押して中を見ると理由が書いてあります）

> GitHub は、リポジトリに **60日間** 変更がないと、この自動実行を止めます。止まるとメールが来るので、**Actions** → **keep-alive** → **Enable workflow** を押してください。

## 手順 8：最初にオーナーとして登録する

1. 手順 6 の URL をスマホかパソコンで開く
2. **新規登録** を押して、ID・パスワード・ニックネーム・招待コード（手順 3 で決めたもの）を入れて登録する
3. **最初に登録した人がオーナー**になります。必ず自分が最初に登録してください
4. 友だちに **URL と招待コード** を教える（パスワードは教えないでください）

## 手順 9：見えてはいけないものが見えないか確かめる（一緒にやります）

公開できたら、2つのアカウント（あなたと友だち1人、または自分の2つ目のアカウント）で次を確かめます。

- [ ] ログインしていない状態では、投稿や写真が何も見えない
- [ ] 友だちのアカウントで、あなたの投稿に「編集する」「削除する」が出ない
- [ ] 友だちのアカウントで、設定画面に「オーナーの設定」（招待コード）が出ない
- [ ] 間違った招待コードでは、メンバーになれない
- [ ] 友だちがいいね・フォローしたものを、あなたが取り消せない

---

## 困ったとき

**登録すると「ID 用の設定（ID_EMAIL）が受け付けられませんでした」と出る**
`config.js` の `ID_EMAIL` に、このアプリ専用のメールアドレス（例：`bokura.gelande@gmail.com`）が入っているか確かめてください。Supabase は、実在するメールの宛先の形でないと登録を受け付けません。**一度だれかが登録したら、`ID_EMAIL` は変えないでください。**

**「サーバーにつながりません」と出る**
`config.js` の URL とキーが正しいか確かめてください。Supabase が一時停止している場合は、Supabase の画面でプロジェクトを開き **Restore project** を押してください。

**友だちがパスワードを忘れた**
Supabase の **SQL Editor** で、次を実行すると仮のパスワードにできます（`taro` をその人の ID に、`仮パスワード` を新しいものに変える）。そのあと本人にアプリの設定画面で変えてもらってください。

```sql
update auth.users
set encrypted_password = extensions.crypt('仮パスワード', extensions.gen_salt('bf'))
where email = 'bokura.gelande+taro@gmail.com';  -- ID_EMAIL の @ の前に「+ID」を付けたもの
```

**写真が保存できない**
容量を守るため、写真は1人150枚まで、全員で2000枚までにしています（アイコンも含む）。古い投稿を消すと空きます。

**困ったメンバーを外したい**
オーナーは、設定画面の「メンバー」から外せます。その人の投稿・いいね・写真も消えます。外した人は、招待コードを変えれば再登録できなくなります。

---

## 仕組みのメモ（気になる人向け）

- 誰が何を見られるかは、Supabase の **RLS（行レベルセキュリティ：表の1行ごとに「誰が読める・書ける」を決めるルール）** で守っています。画面のコードを書き換えられても、ルールは破れません。
- ログインに使う ID は、Supabase の中では、アプリ専用のメールアドレスに「+ID」を付けた形（例：`bokura.gelande+taro@gmail.com`）で保存しています。メンバーのメールアドレスは使いません。メール確認をオフにしているので、登録してもメールは送られません。
- 写真は非公開の置き場所に保存し、メンバーにだけ1時間有効な URL を渡して表示しています。
