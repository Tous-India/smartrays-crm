package com.smartrays.crm.ux

import android.media.AudioManager
import android.media.RingtoneManager
import android.media.ToneGenerator
import android.speech.tts.TextToSpeech
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.util.Locale

/**
 * Sound and speech after an action (2026-12-08, the tap-only brief): a short
 * tone (ToneGenerator — no sound files shipped) and the confirmation spoken
 * aloud with the phone's own text-to-speech engine, in Hindi (hi-IN) or
 * English (en-IN). The JS side (src/feedback/feedback.js) decides when; this
 * only plays. A phone without a Hindi voice falls back to its default voice;
 * a phone without any engine stays silent — never an error.
 */
class FeedbackModule(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {

  private var tts: TextToSpeech? = null
  private var ttsReady = false
  private var pending: Pair<String, String>? = null

  override fun getName(): String = NAME

  @ReactMethod
  fun playTone(kind: String) {
    try {
      val generator = ToneGenerator(AudioManager.STREAM_NOTIFICATION, 90)
      val (tone, ms) = if (kind == "error") ToneGenerator.TONE_PROP_NACK to 400 else ToneGenerator.TONE_PROP_ACK to 250
      generator.startTone(tone, ms)
      android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({ generator.release() }, (ms + 200).toLong())
    } catch (_: Exception) {
      // No audio on this phone right now: the tick and the vibration carry it.
    }
  }

  /**
   * The phone's own notification sound, for a push that arrives while the app
   * is open (Android shows nothing then, so it plays no sound either). Silent
   * and vibrate-only modes are respected by the notification stream.
   */
  @ReactMethod
  fun playNotificationSound() {
    try {
      val uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION) ?: return
      RingtoneManager.getRingtone(context.applicationContext, uri)?.play()
    } catch (_: Exception) {
      // No sound on this phone right now: the banner and the vibration carry it.
    }
  }

  @ReactMethod
  fun speak(text: String, languageTag: String) {
    val engine = tts
    if (engine == null) {
      pending = text to languageTag
      tts = TextToSpeech(context.applicationContext) { status ->
        ttsReady = status == TextToSpeech.SUCCESS
        pending?.let { (queuedText, queuedTag) -> if (ttsReady) say(queuedText, queuedTag) }
        pending = null
      }
      return
    }
    if (!ttsReady) {
      pending = text to languageTag
      return
    }
    say(text, languageTag)
  }

  private fun say(text: String, languageTag: String) {
    val engine = tts ?: return
    try {
      val locale = Locale.forLanguageTag(languageTag)
      if (engine.isLanguageAvailable(locale) >= TextToSpeech.LANG_AVAILABLE) {
        engine.language = locale
      }
      engine.speak(text, TextToSpeech.QUEUE_FLUSH, null, "smartrays-feedback")
    } catch (_: Exception) {
    }
  }

  @ReactMethod
  fun hasVoice(languageTag: String, promise: com.facebook.react.bridge.Promise) {
    val engine = tts
    if (engine == null || !ttsReady) {
      promise.resolve(false)
      return
    }
    promise.resolve(engine.isLanguageAvailable(Locale.forLanguageTag(languageTag)) >= TextToSpeech.LANG_AVAILABLE)
  }

  override fun invalidate() {
    tts?.shutdown()
    tts = null
    super.invalidate()
  }

  companion object {
    const val NAME = "SmartraysFeedback"
  }
}
