<script lang="ts">
  import ChatMenuItem from './ChatMenuItem.svelte'
  import {
    chatsStorage,
    pinMainMenu,
    apiKeyStorage,
    globalStorage,
    setChatSortOption
  } from './Storage'
  import Fa from 'svelte-fa'
  import { faSquarePlus, faKey } from '@fortawesome/free-solid-svg-icons/index'
  import ChatOptionMenu from './ChatOptionMenu.svelte'
  import logo from '../assets/logo.svg'
  import { fromAction } from 'svelte/attachments'
  import { clickOutside } from 'svelte-use-click-outside'
  import { startNewChatWithWarning } from './Util'
  import { chatSortOptions, globalDefaults } from './Settings'
  import { filterChats } from './ChatHistory'
  import { activeChatId } from './RouteState'

  const sortOption = $derived(
    chatSortOptions[$globalStorage.chatSort] || chatSortOptions[globalDefaults.chatSort]
  )
  let search = $state('')
  const sortedChats = $derived(filterChats($chatsStorage, search).toSorted(sortOption.sortFn))
  const hasModels = $derived(!!$apiKeyStorage)

  let showSortMenu = $state(false)
</script>

<aside
  class={['menu main-menu', { pinned: $pinMainMenu }]}
  {@attach fromAction(clickOutside, () => () => {
    $pinMainMenu = false
  })}
>
  <div class="menu-expanse">
    <div class="navbar-brand menu-nav-bar">
      <a class="navbar-item gpt-logo" href="#/">
        <img src={logo} alt="ChatGPT-web" width="24" height="24" />
        <p class="ml-2 is-size-5 has-text-weight-bold">ChatGPT-web</p>
      </a>
      <div class="chat-option-menu navbar-item is-pulled-right">
        <ChatOptionMenu chatId={$activeChatId} />
      </div>
    </div>
    {#if $chatsStorage.length || search}
      <div class="px-2 py-2">
        <input
          class="input"
          type="search"
          placeholder="Search chats"
          aria-label="Search chat titles and messages"
          bind:value={search}
        />
      </div>
    {/if}
    <ul class="menu-list menu-expansion-list">
      {#if sortedChats.length === 0}
        <li>
          <span class="panel-block is-disabled">
            {search.trim() ? 'No matching chats' : 'No chats yet...'}
          </span>
        </li>
      {:else}
        {#each sortedChats as chat, i (chat.id)}
          <ChatMenuItem
            activeChatId={$activeChatId}
            chat={sortedChats[i]}
            prevChat={sortedChats[i - 1]}
            nextChat={sortedChats[i + 1]}
          />
        {/each}
      {/if}
    </ul>
    <div class="level is-mobile bottom-buttons p-1">
      <div class="level-left">
        <div
          class={['dropdown is-left is-up', { 'is-active': showSortMenu }]}
          {@attach fromAction(clickOutside, () => () => {
            showSortMenu = false
          })}
        >
          <div class="dropdown-trigger">
            <button
              class="button"
              aria-haspopup="true"
              aria-controls="dropdown-menu3"
              onclick={(event) => {
                event.stopPropagation()
                event.preventDefault()
                showSortMenu = !showSortMenu
              }}
            >
              <span class="icon"><Fa icon={sortOption.icon} /></span>
            </button>
          </div>
          <div class="dropdown-menu" id="dropdown-menu3" role="menu">
            <div class="dropdown-content">
              {#each Object.values(chatSortOptions) as opt}
                <button
                  type="button"
                  class={['dropdown-item', { 'is-active': sortOption === opt }]}
                  onclick={() => {
                    showSortMenu = false
                    setChatSortOption(opt.value)
                  }}
                >
                  <span class="menu-icon"><Fa icon={opt.icon} /></span>
                  {opt.text}
                </button>
              {/each}
            </div>
          </div>
        </div>
      </div>
      <div class="level-right">
        {#if !hasModels}
          <div class="level-item">
            <a href="#/" class={['panel-block', { 'is-disabled': !hasModels }]}>
              <span class="greyscale mr-1"><Fa icon={faKey} /></span> API Setting
            </a>
          </div>
        {:else}
          <div class="level-item">
            <button
              onclick={async () => {
                $pinMainMenu = false
                await startNewChatWithWarning($activeChatId)
              }}
              class={['panel-block button', { 'is-disabled': !hasModels }]}
              title="Start new chat with default profile"
            >
              <span class="greyscale mr-1"><Fa icon={faSquarePlus} /></span> New chat
            </button>
          </div>
        {/if}
      </div>
    </div>
  </div>
</aside>
