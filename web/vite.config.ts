import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// 設定ファイルは Node で動く。型の定義(@types/node)は入れていないので、使う分だけ書く
declare const process: { env: Record<string, string | undefined> };

export default defineConfig({
  plugins: [sveltekit()],
  server: {
    // 開発中は API をサーバー(8765)に回す。STOCKPORTAL_API で別のサーバーにも向けられる
    proxy: { '/api': process.env.STOCKPORTAL_API ?? 'http://127.0.0.1:8765' }
  }
});
