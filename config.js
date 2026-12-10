// ぼくらのゲレンデ地図：Supabase への接続設定
//
// ここに書いてよいのは、次の2つだけです（どちらも公開してよい値です）。
//   ・Project URL（例：https://abcdefghijkl.supabase.co）
//   ・公開用キー（Publishable key「sb_publishable_…」、または anon key「eyJ…」）
//
// ★ service_role キー（Secret key「sb_secret_…」）は、絶対にここに書かないでください。
//    このファイルは誰でも見られます。書くと、誰でも全データを消せるようになります。

window.GELANDE_CONFIG = {
  SUPABASE_URL: 'https://xxxx.supabase.co',
  SUPABASE_KEY: 'ここに公開用キーを貼る',

  // ID をログインに使うための仕組み（ふつうは変えなくてよい）
  ID_DOMAIN: 'gelande.invalid',
};
