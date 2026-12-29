import { useState } from 'react'
import { Volume2, VolumeX, MessageSquareText } from 'lucide-react'

const MESSAGES = {
  en: {
    label: 'EN',
    langCode: 'en-IN',
    summary: (role, impact) =>
      role === 'citizen'
        ? `ReLoop Citizen mode. Snap waste, confirm category and weight, and show your 4-digit code to the collector. Verified so far: ${impact.verified_kg} kilograms.`
        : `ReLoop Collector mode. Drain Guard hotspots appear first. Claim a pickup, scan QR or enter the 4-digit code, and add a handover photo to verify.`,
  },
  hi: {
    label: 'हिंदी',
    langCode: 'hi-IN',
    summary: (role, impact) =>
      role === 'citizen'
        ? `रीलूप नागरिक मोड। कचरे की फोटो लें, श्रेणी और वजन चुनें, और कलेक्टर को 4 अंकों का कोड दिखाएं। अब तक सत्यापित: ${impact.verified_kg} किलोग्राम।`
        : `रीलूप कलेक्टर मोड। नाले के पास वाले हॉटस्पॉट सबसे ऊपर दिखते हैं। पिकअप क्लेम करें, क्यूआर स्कैन करें या 4 अंकों का कोड और फोटो डालकर सत्यापित करें।`,
  },
  te: {
    label: 'తెలుగు',
    langCode: 'te-IN',
    summary: (role, impact) =>
      role === 'citizen'
        ? `రీలూప్ పౌర మోడ్. వ్యర్థాల ఫోటో తీయండి, వర్గం మరియు బరువు ఎంచుకుని, కలెక్టర్‌కు 4 అంకెల కోడ్ చూపించండి. ఇప్పటివరకు నిర్ధారించబడినది: ${impact.verified_kg} కిలోలు.`
        : `రీలూప్ కలెక్టర్ మోడ్. డ్రెయిన్ హాట్‌స్పాట్‌లు మొదట కనిపిస్తాయి. పికప్ క్లెయిమ్ చేసి, QR స్కాన్ లేదా 4 అంకెల కోడ్ మరియు ఫోటోతో నిర్ధారించండి.`,
  },
}

export default function ReadAloudBar({ role, impact }) {
  const [lang, setLang] = useState('en')
  const [speaking, setSpeaking] = useState(false)
  const [fallbackText, setFallbackText] = useState('')
  const [fallbackReason, setFallbackReason] = useState('')

  const handleSpeak = (targetLang = lang) => {
    const cfg = MESSAGES[targetLang] || MESSAGES.en
    const text = cfg.summary(role, impact)

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setFallbackReason('Speech synthesis not supported on this browser — showing text fallback:')
      setFallbackText(text)
      return
    }

    window.speechSynthesis.cancel()
    const voices = window.speechSynthesis.getVoices()
    const prefix = cfg.langCode.split('-')[0]
    const matchedVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(prefix)
    )

    if (!matchedVoice && targetLang !== 'en') {
      // Voice pack for Hindi/Telugu unavailable on this device -> automatic text fallback
      setFallbackReason(`${cfg.label} voice pack unavailable on this device — showing text fallback:`)
      setFallbackText(text)
      setSpeaking(false)
      return
    }

    const utter = new SpeechSynthesisUtterance(text)
    utter.lang = cfg.langCode
    if (matchedVoice) utter.voice = matchedVoice
    utter.onstart = () => setSpeaking(true)
    utter.onend = () => setSpeaking(false)
    utter.onerror = () => {
      setSpeaking(false)
      setFallbackReason('Audio playback unavailable — showing text fallback:')
      setFallbackText(text)
    }

    // Always show readable caption alongside audio for accessibility
    setFallbackReason('')
    setFallbackText(text)
    window.speechSynthesis.speak(utter)
  }

  const handleStop = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeaking(false)
  }

  return (
    <div className="bg-stone-100 border border-stone-300 rounded-xl p-2 space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {Object.entries(MESSAGES).map(([key, cfg]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setLang(key)
                if (fallbackText) handleSpeak(key)
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                lang === key
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white text-stone-800 border-stone-300'
              }`}
            >
              {cfg.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          {speaking ? (
            <button
              type="button"
              onClick={handleStop}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-600 text-white"
            >
              <VolumeX className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSpeak(lang)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-[#0F766E] text-white"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Read Aloud</span>
            </button>
          )}
        </div>
      </div>

      {fallbackText && (
        <div className="bg-white border border-stone-300 rounded-lg p-2 text-xs text-stone-800 flex items-start gap-1.5">
          <MessageSquareText className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
          <div>
            {fallbackReason && (
              <div className="text-[10px] font-bold text-amber-800 mb-0.5">
                {fallbackReason}
              </div>
            )}
            <span>{fallbackText}</span>
          </div>
        </div>
      )}
    </div>
  )
}
