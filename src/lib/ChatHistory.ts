import type { Chat, Message } from './Types'

export function filterChats(chats: Chat[], search: string) {
  const query = search.trim().toLowerCase()
  if (!query) return chats
  return chats.filter(
    (chat) =>
      (chat.name || `Chat ${chat.id}`).toLowerCase().includes(query) ||
      chat.messages.some((message) => message.content?.toLowerCase().includes(query))
  )
}

export function shouldSuggestTitle(chat: Chat, messages: Message[], after: number) {
  return (
    after > 0 &&
    (!chat.name || chat.name === `Chat ${chat.id}`) &&
    messages.at(-1)?.role === 'user' &&
    messages.filter((message) => message.role === 'user').length === after
  )
}
