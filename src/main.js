import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useAuthStore } from './stores/auth'
import './styles/tokens.css'  // first
import './styles/style.css'   // second (uses the tokens)

async function start() {
  const app = createApp(App)
  app.use(createPinia())
  // Check the login cookie before the router starts, so refreshing a page keeps you logged in.
  await useAuthStore().restore()
  app.use(router).mount('#app')
}

start()