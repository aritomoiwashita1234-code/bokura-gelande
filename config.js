// Gelände vlog：Supabase への接続設定
//
// ここに書いてよいのは、次の2つだけです（どちらも公開してよい値です）。
//   ・Project URL（例：https://abcdefghijkl.supabase.co）
//   ・公開用キー（Publishable key「sb_publishable_…」、または anon key「eyJ…」）
//
// ★ service_role キー（Secret key「sb_secret_…」）は、絶対にここに書かないでください。
//    このファイルは誰でも見られます。書くと、誰でも全データを消せるようになります。

window.GELANDE_CONFIG = {
  SUPABASE_URL: 'https://oywgbfxmfvnreyhovfdk.supabase.co',
  SUPABASE_KEY: 'sb_publishable_pmzbsiO8PhN5p_Yx_faWew_k6pSL_-n',

  // ID をログインに使うための仕組み。
  // このアプリ専用に作ったメールアドレスを書く（例：'bokura.gelande@gmail.com'）。
  // 「taro」という ID は、Supabase の中では 'bokura.gelande+taro@gmail.com' として保存されます。
  // ★ 一度だれかが登録したら、変えないでください（ログインできなくなります）。
  ID_EMAIL: 'ski-japan@outlook.jp',
};
