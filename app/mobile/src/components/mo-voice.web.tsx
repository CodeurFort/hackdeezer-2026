// Mo's live line in the browser: ElevenLabs' React SDK itself. A phone gets the same controls from mo-voice.tsx, which
// runs ElevenLabs' browser client in a web view; the call screen (mo-call.tsx) is the same on both.
export { ConversationProvider, useConversation } from '@elevenlabs/react';

/** The microphone, asked for once before the call (the SDK then opens its own): a refusal is said on screen. */
export async function askMicrophone() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  stream.getTracks().forEach((t) => t.stop());
}
