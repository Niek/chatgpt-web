<script lang="ts">
  import Router, { replace, router } from 'svelte-spa-router'
  import { wrap } from 'svelte-spa-router/wrap'

  import Navbar from './lib/Navbar.svelte'
  import Sidebar from './lib/Sidebar.svelte'
  import Home from './lib/Home.svelte'
  import NewChat from './lib/NewChat.svelte'
  import { chatsStorage } from './lib/Storage'
  import { modalStack } from './lib/Modals'
  import { dispatchModalEsc, checkModalEsc } from './lib/Util'
  import { set as setOpenAI } from './lib/providers/openai/util'
  import { hasActiveModels } from './lib/Models'
  import { routeLocation } from './lib/RouteState'

  // Check if the API key is passed in as a "key" query parameter - if so, save it
  // Example: https://niek.github.io/chatgpt-web/#/?key=sk-...
  const urlParams: URLSearchParams = new URLSearchParams(router.querystring || '')
  if (urlParams.has('key')) {
    setOpenAI({ apiKey: urlParams.get('key') as string })
  }

  // The definition of the routes with some conditions
  const routes = {
    '/': Home,

    '/chat/new': wrap({
      component: NewChat,
      conditions: () => {
        return hasActiveModels()
      }
    }),

    '/chat/:chatId': wrap({
      asyncComponent: () => import('./lib/Chat.svelte'),
      conditions: (detail) => {
        return (
          $chatsStorage.find((chat) => chat.id === parseInt(detail?.params?.chatId as string)) !==
          undefined
        )
      }
    }),

    '*': Home
  }

  let didInitializeRoute = false

  $effect(() => {
    if ($routeLocation) {
      if (didInitializeRoute) dispatchModalEsc()
      else didInitializeRoute = true
    }
  })
</script>

<Navbar />
<div class="side-bar-column">
  <Sidebar />
</div>
<div class="main-content-column" id="content">
  <Router {routes} onConditionsFailed={() => replace('/')} />
</div>

{#each $modalStack as modal, index (modal)}
  {#if index === $modalStack.length - 1}
    <modal.component {...modal.props} />
  {/if}
{/each}

<svelte:window onkeydown={checkModalEsc} />
