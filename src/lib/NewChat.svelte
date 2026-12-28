<script lang="ts">
  import { replace, router } from 'svelte-spa-router'
  import { addChat, setChatSettingValueByKey } from './Storage'
  import { getProfile, restartProfile } from './Profiles'
  import { getChatDefaults, hasChatSetting } from './Settings'
  import { onMount } from 'svelte'

  // Create the new chat instance then redirect to it

  onMount(async () => {
    const urlParams: URLSearchParams = new URLSearchParams(router.querystring || '')
    const chatId = urlParams.has('p')
      ? await addChat(await getProfile(urlParams.get('p') || ''))
      : await addChat()
    Object.keys(getChatDefaults()).forEach((k) => {
      if (urlParams.has(k) && hasChatSetting(k as any)) {
        setChatSettingValueByKey(chatId, k as any, urlParams.get(k))
      }
    })

    await restartProfile(chatId)
    replace(`/chat/${chatId}`)
  })
</script>
