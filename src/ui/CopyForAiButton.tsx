import { useState } from 'react'

const LABELS = { idle: 'Copy this for the AI', copied: 'Copied for the AI', failed: "Couldn't copy: select the text instead" }

/** Copies a problem with an AI's room, so the person can paste it back into the chat. */
export function CopyForAiButton({ text }: { text: string }) {
  const [copy, setCopy] = useState<keyof typeof LABELS>('idle')
  const copyText = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text)
      setCopy('copied')
    } catch {
      setCopy('failed')
    }
  }
  return (
    <button type="button" onClick={() => void copyText()}>
      {LABELS[copy]}
    </button>
  )
}
