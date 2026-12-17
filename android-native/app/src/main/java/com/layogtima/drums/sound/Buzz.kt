package com.layogtima.drums.sound

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/** The beat as a tap under the fingers: clear and short, and firmer on the one. */
class Buzz(context: Context) {
    private val motor: Vibrator = if (Build.VERSION.SDK_INT >= 31) {
        (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
    } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
    }

    private val one = effect(strong = true)
    private val rest = effect(strong = false)

    private fun effect(strong: Boolean): VibrationEffect = if (Build.VERSION.SDK_INT >= 29) {
        VibrationEffect.createPredefined(if (strong) VibrationEffect.EFFECT_HEAVY_CLICK else VibrationEffect.EFFECT_CLICK)
    } else {
        VibrationEffect.createOneShot(if (strong) 24 else 12, VibrationEffect.DEFAULT_AMPLITUDE)
    }

    val works get() = motor.hasVibrator()

    fun beat(first: Boolean) = motor.vibrate(if (first) one else rest)
}
