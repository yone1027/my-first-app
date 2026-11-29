/** データの時点(/api/status)。レイアウトが1回だけ読み、メニューとまとめの画面で共有する(§5.7)。 */

import type { Status } from './api';

export const shared = $state<{ status: Status | null }>({ status: null });
