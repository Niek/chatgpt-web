import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filterChats, shouldSuggestTitle } from './ChatHistory.ts'

const user = { role: 'user', content: 'Book a train' }
const assistant = { role: 'assistant', content: 'Try the night service.' }
const chat = { id: 2, name: 'Chat 2', messages: [user, assistant] }

test('search matches titles and messages literally, preserving order and the full history', () => {
  const other = { id: 1, name: 'Night walks', messages: [] }
  const chats = [chat, other]
  assert.equal(filterChats(chats, '  '), chats)
  assert.deepEqual(filterChats(chats, ' NIGHT '), chats)
  assert.deepEqual(filterChats(chats, 'walks'), [other])
  assert.deepEqual(filterChats(chats, 'a Train'), [chat])
  assert.deepEqual(filterChats(chats, '.*'), [])
  assert.equal(chats.length, 2)
})

test('only request a title at the chosen user prompt in an unnamed chat', () => {
  const first = [{ role: 'system' }, user]
  const second = [...first, assistant, user]
  assert.equal(shouldSuggestTitle(chat, first, undefined), false)
  assert.equal(shouldSuggestTitle(chat, first, 0), false)
  assert.equal(shouldSuggestTitle(chat, first, 1), true)
  assert.equal(shouldSuggestTitle(chat, first, 2), false)
  assert.equal(shouldSuggestTitle(chat, [...first, assistant], 1), false)
  assert.equal(shouldSuggestTitle(chat, second, 1), false)
  assert.equal(shouldSuggestTitle(chat, second, 2), true)
  assert.equal(shouldSuggestTitle({ ...chat, name: 'Trip' }, second, 2), false)
})
