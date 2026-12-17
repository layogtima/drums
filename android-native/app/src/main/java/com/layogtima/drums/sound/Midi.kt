package com.layogtima.drums.sound

import android.app.Application
import android.content.Context
import android.content.pm.PackageManager
import android.media.midi.MidiDevice
import android.media.midi.MidiDeviceInfo
import android.media.midi.MidiManager
import android.media.midi.MidiReceiver
import android.os.Handler
import android.os.Looper
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** What an electronic kit says. [vel] and [open] run from 0 to 1. */
interface MidiEar {
    fun note(note: Int, vel: Float)

    /** Poly aftertouch: a hand on a cymbal's edge. */
    fun grabbed(note: Int)

    /** The hi-hat's pedal: 1 is open. */
    fun pedal(open: Float)
}

/**
 * Reads MIDI a byte at a time. Messages can be split or run together however the cable likes, a repeated kind of
 * message may leave its first byte out, and clock ticks can land in the middle of anything.
 */
class MidiReader(private val ear: MidiEar) {
    private var status = 0
    private var first = -1

    fun read(bytes: ByteArray, from: Int, count: Int) {
        for (i in from until from + count) byte(bytes[i].toInt() and 0xFF)
    }

    private fun byte(b: Int) {
        if (b >= 0xF8) return
        if (b >= 0x80) {
            status = if (b < 0xF0) b and 0xF0 else 0
            first = -1
            return
        }
        if (status == 0 || status == 0xC0 || status == 0xD0) return
        if (first < 0) {
            first = b
            return
        }
        val note = first
        first = -1
        when (status) {
            0x90 -> if (b > 0) ear.note(note, (b / 127f).coerceAtLeast(0.05f))
            0xA0 -> if (b > 0) ear.grabbed(note)
            0xB0 -> if (note == 4) ear.pedal(1 - b / 127f)
        }
    }
}

/** Electronic kits, over USB or Bluetooth. Anything plugged in plays at once, with nothing to set up. */
class Midi(app: Application, private val ear: MidiEar) {
    private val manager = if (app.packageManager.hasSystemFeature(PackageManager.FEATURE_MIDI)) {
        app.getSystemService(Context.MIDI_SERVICE) as? MidiManager
    } else {
        null
    }
    private val main = Handler(Looper.getMainLooper())
    private val open = HashMap<Int, MidiDevice>()
    private val _kit = MutableStateFlow<String?>(null)
    private var on = false

    /** The name of the kit that is plugged in, if there is one. */
    val kit: StateFlow<String?> = _kit.asStateFlow()

    private val comings = object : MidiManager.DeviceCallback() {
        override fun onDeviceAdded(device: MidiDeviceInfo) = connect(device)

        override fun onDeviceRemoved(device: MidiDeviceInfo) {
            open.remove(device.id)?.close()
            tell()
        }
    }

    @Suppress("DEPRECATION")
    fun start() {
        val m = manager ?: return
        if (on) return
        on = true
        m.registerDeviceCallback(comings, main)
        for (device in m.devices) connect(device)
    }

    fun stop() {
        if (!on) return
        on = false
        manager?.unregisterDeviceCallback(comings)
        open.values.forEach { it.close() }
        open.clear()
        tell()
    }

    private fun connect(info: MidiDeviceInfo) {
        // Other apps can offer themselves as instruments. Only real ones are wanted.
        if (info.outputPortCount == 0 || info.type == MidiDeviceInfo.TYPE_VIRTUAL || info.id in open) return
        manager?.openDevice(info, { device ->
            if (device == null) return@openDevice
            if (!on || info.id in open) {
                device.close()
                return@openDevice
            }
            open[info.id] = device
            for (port in info.ports) {
                if (port.type != MidiDeviceInfo.PortInfo.TYPE_OUTPUT) continue
                val reader = MidiReader(ear)
                device.openOutputPort(port.portNumber)?.connect(object : MidiReceiver() {
                    override fun onSend(msg: ByteArray, offset: Int, count: Int, timestamp: Long) = reader.read(msg, offset, count)
                })
            }
            tell()
        }, main)
    }

    private fun tell() {
        _kit.value = open.values.firstOrNull()?.info?.properties?.run {
            getString(MidiDeviceInfo.PROPERTY_NAME) ?: getString(MidiDeviceInfo.PROPERTY_PRODUCT) ?: "An electronic kit"
        }
    }
}
