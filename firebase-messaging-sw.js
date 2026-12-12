/* FCM用: 本番では firebase compat を読み込み messagingSenderId を設定する */
self.addEventListener('push',e=>{const d=e.data?e.data.json():{};self.registration.showNotification((d.notification&&d.notification.title)||'QuestBoard',{body:(d.notification&&d.notification.body)||''})})
