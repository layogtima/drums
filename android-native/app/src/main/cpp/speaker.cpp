// Connects the engine to the phone's speaker, by the shortest road Android offers, and to Kotlin (sound/Engine.kt).

#include <jni.h>
#include <oboe/Oboe.h>

#include <cstring>
#include <ctime>

#include "engine.h"

namespace {

constexpr int kRate = 48000;

int64_t nowNanos() {
    timespec t{};
    clock_gettime(CLOCK_MONOTONIC, &t);
    return (int64_t)t.tv_sec * 1000000000 + t.tv_nsec;
}

class Speaker : public oboe::AudioStreamDataCallback, public oboe::AudioStreamErrorCallback {
public:
    drums::Engine engine{(float)kRate};
    std::unique_ptr<drums::Kit> making;

    bool open() {
        std::lock_guard<std::mutex> lock(gate_);
        wanted_ = true;
        return openLocked();
    }

    void close() {
        std::lock_guard<std::mutex> lock(gate_);
        wanted_ = false;
        if (stream_) {
            stream_->stop();
            stream_->close();
            stream_.reset();
        }
    }

    /** Seconds between a frame being written and being heard, or -1 when the phone won't say. */
    double latency() {
        std::lock_guard<std::mutex> lock(gate_);
        if (!stream_) return -1;
        const auto ms = stream_->calculateLatencyMillis();
        return ms ? ms.value() / 1000 : -1;
    }

    std::string describe() {
        std::lock_guard<std::mutex> lock(gate_);
        if (!stream_) return "closed";
        char s[200];
        snprintf(s, sizeof s, "%s, %s, %s, %d Hz, burst %d, buffer %d, late starts %d",
                 oboe::convertToText(stream_->getAudioApi()), oboe::convertToText(stream_->getPerformanceMode()),
                 oboe::convertToText(stream_->getSharingMode()), stream_->getSampleRate(), stream_->getFramesPerBurst(),
                 stream_->getBufferSizeInFrames(), stream_->getXRunCount().value());
        return s;
    }

    oboe::DataCallbackResult onAudioReady(oboe::AudioStream* stream, void* data, int32_t frames) override {
        engine.render(static_cast<float*>(data), frames, nowNanos());
        // Room for one more burst each time the phone can't keep up, and no more than it needs.
        tuner_->tune();
        (void)stream;
        return oboe::DataCallbackResult::Continue;
    }

    void onErrorAfterClose(oboe::AudioStream*, oboe::Result) override {
        // Headphones came or went: carry on through whatever is there now.
        std::lock_guard<std::mutex> lock(gate_);
        stream_.reset();
        if (wanted_) openLocked();
    }

private:
    bool openLocked() {
        if (stream_) return true;
        oboe::AudioStreamBuilder b;
        b.setDirection(oboe::Direction::Output)
            ->setPerformanceMode(oboe::PerformanceMode::LowLatency)
            ->setSharingMode(oboe::SharingMode::Exclusive)
            ->setFormat(oboe::AudioFormat::Float)
            ->setFormatConversionAllowed(true)
            ->setChannelCount(2)
            ->setSampleRate(kRate)
            ->setSampleRateConversionQuality(oboe::SampleRateConversionQuality::Medium)
            ->setUsage(oboe::Usage::Media)
            ->setContentType(oboe::ContentType::Music)
            ->setDataCallback(this)
            ->setErrorCallback(this);
        if (b.openStream(stream_) != oboe::Result::OK) {
            stream_.reset();
            return false;
        }
        tuner_ = std::make_unique<oboe::LatencyTuner>(*stream_);
        return stream_->requestStart() == oboe::Result::OK;
    }

    std::mutex gate_;
    std::shared_ptr<oboe::AudioStream> stream_;
    std::unique_ptr<oboe::LatencyTuner> tuner_;
    bool wanted_ = false;
};

Speaker& speaker() {
    static auto* one = new Speaker;  // for as long as the app lives
    return *one;
}

/** A 16 or 24-bit PCM WAV, mixed to mono if it has to be. */
drums::Sample readWav(const uint8_t* d, size_t n) {
    drums::Sample out;
    int channels = 1;
    size_t bytes = 2;
    for (size_t at = 12; at + 8 <= n;) {
        uint32_t size;
        memcpy(&size, d + at + 4, 4);
        const uint8_t* body = d + at + 8;
        size = (uint32_t)std::min<size_t>(size, n - at - 8);
        if (!memcmp(d + at, "fmt ", 4) && size >= 16) {
            uint16_t ch, bits;
            uint32_t rate;
            memcpy(&ch, body + 2, 2);
            memcpy(&rate, body + 4, 4);
            memcpy(&bits, body + 14, 2);
            bytes = bits == 24 ? 3 : 2;
            channels = std::max<int>(1, ch);
            out.rate = (float)rate;
        } else if (!memcmp(d + at, "data", 4)) {
            const size_t frames = size / bytes / (size_t)channels;
            out.pcm.resize(frames);
            for (size_t i = 0; i < frames; i++) {
                float sum = 0;
                for (int c = 0; c < channels; c++) {
                    int16_t x;
                    memcpy(&x, body + (i * (size_t)channels + (size_t)c) * bytes + (bytes - 2), 2);  // of 24 bits, the top 16 are plenty
                    sum += x;
                }
                out.pcm[i] = sum / 32768.0f / (float)channels;
            }
        }
        at += 8 + size + (size & 1);
    }
    return out;
}

}  // namespace

#define ENGINE(ret, name) extern "C" JNIEXPORT ret JNICALL Java_com_layogtima_drums_sound_Engine_##name

ENGINE(jboolean, open)(JNIEnv*, jobject) { return speaker().open(); }
ENGINE(void, close)(JNIEnv*, jobject) { speaker().close(); }
ENGINE(jstring, describe)(JNIEnv* env, jobject) { return env->NewStringUTF(speaker().describe().c_str()); }
ENGINE(jdouble, latency)(JNIEnv*, jobject) { return speaker().latency(); }
ENGINE(void, start)(JNIEnv*, jobject, jboolean countIn) { speaker().engine.start(countIn); }
ENGINE(void, stop)(JNIEnv*, jobject) { speaker().engine.stop(); }
ENGINE(void, setBpm)(JNIEnv*, jobject, jdouble bpm) { speaker().engine.setBpm(bpm); }
ENGINE(void, setOptions)(JNIEnv*, jobject, jboolean click, jboolean ands, jboolean notes) {
    speaker().engine.setOptions(click, ands, notes);
}
ENGINE(jboolean, hit)(JNIEnv*, jobject, jint voice, jfloat vel) { return speaker().engine.hit(voice, vel); }
ENGINE(jboolean, choke)(JNIEnv*, jobject, jint voice) { return speaker().engine.choke(voice); }
ENGINE(jint, sounding)(JNIEnv*, jobject) { return speaker().engine.sounding(); }

ENGINE(void, place)(JNIEnv* env, jobject, jdoubleArray out) {
    const drums::Place p = speaker().engine.place();
    const double since = (double)(nowNanos() - p.atNanos) / 1e9;
    const double v[3] = {p.playing ? 1.0 : 0.0, p.beat + (p.playing ? since * p.bpm / 60 : 0), p.bpm};
    env->SetDoubleArrayRegion(out, 0, 3, v);
}

ENGINE(void, scope)(JNIEnv* env, jobject, jfloatArray out) {
    const jsize n = env->GetArrayLength(out);
    std::vector<float> v((size_t)n);
    speaker().engine.scope(v.data(), n);
    env->SetFloatArrayRegion(out, 0, n, v.data());
}

ENGINE(void, setLoop)(JNIEnv* env, jobject, jdouble beats, jint countIn, jdoubleArray at, jintArray clicks, jintArray voices, jfloatArray vels) {
    auto loop = std::make_unique<drums::Loop>();
    loop->beats = beats;
    loop->countIn = countIn;
    const auto n = (size_t)env->GetArrayLength(at);
    std::vector<jdouble> b(n);
    std::vector<jint> c(n), v(n);
    std::vector<jfloat> l(n);
    env->GetDoubleArrayRegion(at, 0, (jsize)n, b.data());
    env->GetIntArrayRegion(clicks, 0, (jsize)n, c.data());
    env->GetIntArrayRegion(voices, 0, (jsize)n, v.data());
    env->GetFloatArrayRegion(vels, 0, (jsize)n, l.data());
    for (size_t i = 0; i < n; i++) loop->events.push_back({b[i], c[i], v[i], l[i]});
    speaker().engine.setLoop(std::move(loop));
}

ENGINE(void, kitBegin)(JNIEnv*, jobject, jfloat drift) {
    speaker().making = std::make_unique<drums::Kit>();
    speaker().making->drift = drift;
}
ENGINE(void, kitVoice)(JNIEnv*, jobject, jint voice, jfloat gain, jfloat pan, jfloat rate, jfloat send, jint layers) {
    auto& p = speaker().making->parts.at((size_t)voice);
    p.gain = gain;
    p.pan = pan;
    p.rate = rate;
    p.send = send;
    p.layers.resize((size_t)layers);
}
ENGINE(void, kitTake)(JNIEnv* env, jobject, jint voice, jint layer, jbyteArray wav) {
    const auto n = (size_t)env->GetArrayLength(wav);
    std::vector<uint8_t> d(n);
    env->GetByteArrayRegion(wav, 0, (jsize)n, reinterpret_cast<jbyte*>(d.data()));
    speaker().making->parts.at((size_t)voice).layers.at((size_t)layer).push_back(readWav(d.data(), n));
}
ENGINE(void, kitDone)(JNIEnv*, jobject) { speaker().engine.setKit(std::move(speaker().making)); }
