import { createApp } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import { pages } from '../shared/protocol.mjs'
import App from './App.vue'
import TextPage from './pages/TextPage.vue'
import './style.css'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/home' },
    ...pages.map((page) => ({ path: page.path, name: page.id, component: TextPage, props: { page } })),
    { path: '/:pathMatch(.*)*', redirect: '/home' },
  ],
})

createApp(App).use(router).mount('#app')

