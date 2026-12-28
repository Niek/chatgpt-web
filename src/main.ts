import 'bulma/css/bulma.css'
import './app.css'
import { mount } from 'svelte'
import App from './App.svelte'
import { loadDockerConfig } from './lib/DockerConfig'

// Direct links to saved chats need the configured paths before the first request.
if (import.meta.env.MODE === 'docker') await loadDockerConfig()

const app = mount(App, {
  target: document.getElementById('app') as HTMLElement
})

export default app
