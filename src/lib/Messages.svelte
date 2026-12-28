<script lang="ts">
  // Iterate messages
  import type { Chat } from './Types'
  import { globalStorage, currentChatMessages } from './Storage'
  import EditMessage from './EditMessage.svelte'

  interface Props {
    chatId: number
    chat: Chat
  }

  let { chatId, chat }: Props = $props()

  let chatSettings = $derived(chat.settings)
</script>

<!-- Streaming mutates existing messages. Read the store-backed array on each update. -->
{#each $currentChatMessages as message, i (message.uuid)}
  {#if
    !($currentChatMessages[i].summarized && $globalStorage.hideSummarized) &&
    !(i === 0 && $currentChatMessages[i].role === 'system' && !chatSettings.useSystemPrompt)
  }
    <EditMessage message={$currentChatMessages[i]} {chatId} {chat} />
  {/if}
{/each}
