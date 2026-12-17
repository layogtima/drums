#include "engine.h"

#include <algorithm>
#include <cmath>

namespace drums {

namespace {
constexpr float kPi = 3.14159265f;
/** Two beats this close are the same beat. */
constexpr double kSame = 1e-7;
}  // namespace

int layerFor(float vel, int layers) {
    if (layers < 2) return 0;
    return std::clamp((int)std::lround((vel - 0.3f) / 0.7f * (layers - 1)), 0, layers - 1);
}

Engine::Engine(float sampleRate) : sr_(sampleRate) {
    makeClicks();
    const float ms[4] = {29.7f, 37.1f, 41.1f, 43.7f};
    for (int i = 0; i < 4; i++) {
        lines_[i].assign((size_t)(ms[i] * 0.001f * sr_), 0.0f);
        // Each trip round loses what it must for the room to be silent in about a second.
        back_[i] = std::pow(10.0f, -3.0f * ms[i] * 0.001f / 1.08f);
    }
}

/** A sine that drops a fifth as it fades: short enough to stay out of the way, pitched so the one is unmistakable. */
void Engine::makeClicks() {
    const float hz[4] = {1568, 1047, 784, 1319};
    const float level[4] = {0.5f, 0.34f, 0.16f, 0.34f};
    for (int k = 0; k < 4; k++) {
        Sample& s = clicks_[k];
        s.rate = sr_;
        s.pcm.resize((size_t)(0.06f * sr_));
        double phase = 0;
        for (size_t i = 0; i < s.pcm.size(); i++) {
            const float t = i / sr_;
            const float f = hz[k] * std::pow(1.5f, std::max(0.0f, 1 - t / 0.012f));
            phase += 2 * kPi * f / sr_;
            const float up = std::min(1.0f, t / 0.0015f);
            const float down = t < 0.0015f ? 1 : std::pow(0.0001f / level[k], (t - 0.0015f) / 0.0485f);
            s.pcm[i] = std::sin((float)phase) * level[k] * up * (t > 0.05f ? 0 : down);
        }
    }
}

// ── handing things over ─────────────────────────────────────────────────────

template <class T>
void Engine::retire(T* now, std::vector<std::unique_ptr<T>>& kept) {
    const void* inUse;
    const void* wanted;
    if constexpr (std::is_same_v<T, Kit>) {
        inUse = kitInUse_.load();
        wanted = kit_.load();
    } else {
        inUse = loopInUse_.load();
        wanted = nextLoop_.load();
    }
    // The newest few always stay: the audio thread may have picked one up a moment ago.
    const size_t stay = 4;
    for (size_t i = 0; i + stay < kept.size();) {
        if (kept[i].get() != inUse && kept[i].get() != wanted && kept[i].get() != now) kept.erase(kept.begin() + (long)i);
        else i++;
    }
}

void Engine::setKit(std::unique_ptr<Kit> kit) {
    std::lock_guard<std::mutex> lock(handover_);
    Kit* now = kit.get();
    kits_.push_back(std::move(kit));
    kit_ = now;
    // Voices already ringing hold on to samples in the old kit, so kits are kept; there are only ever a few.
}

void Engine::setLoop(std::unique_ptr<Loop> loop) {
    std::lock_guard<std::mutex> lock(handover_);
    std::stable_sort(loop->events.begin(), loop->events.end(), [](const Event& a, const Event& b) { return a.beat < b.beat; });
    Loop* now = loop.get();
    loops_.push_back(std::move(loop));
    nextLoop_ = now;
    retire(now, loops_);
}

void Engine::start(bool countIn) {
    countInAsked_ = countIn;
    playAsked_ = true;
    startAsked_++;
}

void Engine::stop() { playAsked_ = false; }

void Engine::setOptions(bool click, bool ands, bool notes) {
    click_ = click;
    ands_ = ands;
    notes_ = notes;
}

void Engine::setLevels(float click, float kit) {
    clickLevel_ = click;
    kitLevel_ = kit;
}

bool Engine::send(Command c) {
    std::lock_guard<std::mutex> lock(senders_);
    const uint32_t t = tail_.load(std::memory_order_relaxed);
    if (t - head_.load(std::memory_order_acquire) >= queue_.size()) return false;
    queue_[t % queue_.size()] = c;
    tail_.store(t + 1, std::memory_order_release);
    return true;
}

bool Engine::hit(int voice, float vel) { return voice >= 0 && voice < kVoices && send({voice, vel, false}); }
bool Engine::choke(int voice) { return voice >= 0 && voice < kVoices && send({voice, 0, true}); }

Place Engine::place() const {
    Place p;
    for (;;) {
        const uint32_t a = placeSeq_.load();
        p.playing = placePlaying_;
        p.beat = placeBeat_;
        p.bpm = placeBpm_;
        p.atNanos = placeNanos_;
        if (!(a & 1) && a == placeSeq_.load()) return p;
    }
}

void Engine::scope(float* out, int n) const {
    const uint32_t end = scopeAt_.load(std::memory_order_acquire);
    n = std::min(n, kScope);
    for (int i = 0; i < n; i++) out[i] = scope_[(end - (uint32_t)n + (uint32_t)i) % kScope].load(std::memory_order_relaxed);
}

// ── the audio thread ────────────────────────────────────────────────────────

float Engine::noise() {
    seed_ ^= seed_ << 13;
    seed_ ^= seed_ >> 17;
    seed_ ^= seed_ << 5;
    return (float)(int32_t)seed_ / 2147483648.0f;
}

/** A voice with nothing to do, or else the one that has been ringing longest. */
Engine::Playing& Engine::freeVoice() {
    Playing* oldest = &voices_[0];
    for (Playing& v : voices_) {
        if (!v.sample) return v;
        if (v.born < oldest->born) oldest = &v;
    }
    return *oldest;
}

void Engine::release(int voice, int delay) {
    const float quick = voice == kHatOpen ? 0.018f : 0.03f;
    for (Playing& v : voices_) {
        if (v.sample && !v.click && v.voice == voice && v.delay <= delay) v.fadeStep = std::exp(-1.0f / (quick * sr_));
    }
}

void Engine::strike(int voice, float vel, int delay) {
    const Kit* kit = kitInUse_.load(std::memory_order_relaxed);
    if (!kit) return;
    // Closing the hats chokes whatever open hat is still ringing.
    if (voice == kHatClosed || voice == kHatPedal) release(kHatOpen, delay);
    const VoicePart& part = kit->parts[voice];
    if (part.layers.empty()) return;
    const int li = layerFor(vel, (int)part.layers.size());
    const auto& takes = part.layers[li];
    if (takes.empty()) return;
    int& turn = turn_[voice][li % 8];
    turn = (turn + 1) % (int)takes.size();

    Playing& v = freeVoice();
    v = Playing{};
    v.sample = &takes[turn];
    v.step = v.sample->rate / sr_ * part.rate * (1 + noise() * kit->drift);
    // Layered sounds already get louder with the layer; a single sample has to do it all by gain.
    const float g = part.gain * (part.layers.size() > 1 ? 0.45f + 0.55f * vel : 0.16f + 0.84f * vel * vel);
    const float turnTo = (part.pan + 1) * kPi / 4;
    v.left = g * std::cos(turnTo);
    v.right = g * std::sin(turnTo);
    v.send = part.send;
    v.delay = delay;
    v.voice = voice;
    v.born = ++strikes_;
}

void Engine::click(int kind, int delay) {
    Playing& v = freeVoice();
    v = Playing{};
    v.sample = &clicks_[kind];
    v.left = v.right = clickLevel_.load(std::memory_order_relaxed);
    v.delay = delay;
    v.click = true;
    v.born = ++strikes_;
}

void Engine::fire(const Event& e, int delay) {
    if (e.click >= 0) {
        if (click_ && (e.click != kAnd || ands_)) click(e.click, delay);
    } else if (notes_) {
        // No drummer hits twice the same: a little give in how hard, none in when.
        strike(e.voice, std::clamp(e.vel + noise() * 0.05f, 0.05f, 1.0f), delay);
    }
}

/** Everything that falls in the next `frames`, each at its own frame. */
void Engine::schedule(int frames) {
    const double perFrame = bpm_.load(std::memory_order_relaxed) / 60.0 / sr_;
    const double end = beat_ + frames * perFrame;
    const auto at = [&](double beat) { return std::clamp((int)std::lround((beat - beat_) / perFrame), 0, frames - 1); };

    while (nextCount_ < 0 && nextCount_ < end - kSame) {
        click(kCount, at(nextCount_));
        nextCount_++;
    }
    while (loop_ && nextCount_ >= 0) {
        if (nextEvent_ < loop_->events.size()) {
            const Event& e = loop_->events[nextEvent_];
            if (passStart_ + e.beat >= end - kSame) break;
            fire(e, at(passStart_ + e.beat));
            nextEvent_++;
        } else {
            // The end of a pass. Whatever was handed over meanwhile takes its turn now.
            if (passStart_ + loop_->beats >= end - kSame) break;
            passStart_ += loop_->beats;
            nextEvent_ = 0;
            loop_ = nextLoop_.load();
            loopInUse_ = loop_;
        }
    }
    beat_ = end;
}

void Engine::mix(float* out, int frames) {
    std::fill(out, out + frames * 2, 0.0f);
    const float kitLevel = kitLevel_.load(std::memory_order_relaxed);
    // The kit goes to the room as well; the click never does. Rendered in short runs, to keep the sends on the stack.
    int busy = 0;
    for (int from = 0; from < frames;) {
        const int n = std::min(frames - from, 128);
        float wet[128] = {}, drums[128] = {};
        busy = 0;
        for (Playing& v : voices_) {
            if (!v.sample) continue;
            busy++;
            const float* pcm = v.sample->pcm.data();
            const double last = (double)v.sample->pcm.size() - 1;
            const float level = v.click ? 1 : kitLevel;
            int i = std::min(v.delay, n);
            v.delay -= i;
            for (; i < n; i++) {
                if (v.pos >= last || v.fade < 0.0005f) {
                    v.sample = nullptr;
                    break;
                }
                const size_t k = (size_t)v.pos;
                const float t = (float)(v.pos - (double)k);
                const float x = (pcm[k] + (pcm[k + 1] - pcm[k]) * t) * v.fade * level;
                out[(from + i) * 2] += x * v.left;
                out[(from + i) * 2 + 1] += x * v.right;
                wet[i] += x * (v.left + v.right) * 0.7f * v.send;
                if (!v.click) drums[i] += x * (v.left + v.right) * 0.5f;
                v.pos += v.step;
                v.fade *= v.fadeStep;
            }
        }
        for (int i = 0; i < n; i++) {
            float d[4], sum = 0;
            for (int l = 0; l < 4; l++) {
                d[l] = lines_[l][lineAt_[l]];
                damp_[l] += 0.55f * (d[l] - damp_[l]);
                sum += damp_[l];
            }
            for (int l = 0; l < 4; l++) {
                lines_[l][lineAt_[l]] = wet[i] + (damp_[l] - sum * 0.5f) * back_[l] + 1e-18f;
                if (++lineAt_[l] == lines_[l].size()) lineAt_[l] = 0;
            }
            float left = out[(from + i) * 2] + (d[0] + d[2]) * 0.9f;
            float right = out[(from + i) * 2 + 1] + (d[1] + d[3]) * 0.9f;

            // Over about -14 dB, four to one; then everything up a little to make good.
            const float peak = std::max(std::fabs(left), std::fabs(right)) * 0.9f;
            env_ += (peak - env_) * (peak > env_ ? 1 - std::exp(-1 / (0.002f * sr_)) : 1 - std::exp(-1 / (0.15f * sr_)));
            const float gain = 1.6f * 0.9f * (env_ > 0.2f ? std::pow(env_ / 0.2f, -0.75f) : 1);
            left = std::tanh(left * gain);
            right = std::tanh(right * gain);
            out[(from + i) * 2] = left;
            out[(from + i) * 2 + 1] = right;
            const uint32_t s = scopeAt_.load(std::memory_order_relaxed);
            scope_[s % kScope].store(drums[i] + (d[0] + d[1] + d[2] + d[3]) * 0.45f, std::memory_order_relaxed);
            scopeAt_.store(s + 1, std::memory_order_release);
        }
        from += n;
    }
    sounding_ = busy;
}

void Engine::render(float* stereo, int frames, int64_t nowNanos) {
    kitInUse_ = kit_.load();
    for (uint32_t h = head_.load(std::memory_order_relaxed); h != tail_.load(std::memory_order_acquire); h++) {
        const Command c = queue_[h % queue_.size()];
        if (c.choke) release(c.voice, 0);
        else strike(c.voice, c.vel, 0);
        head_.store(h + 1, std::memory_order_release);
    }

    const uint32_t asked = startAsked_;
    if (asked != started_) {
        started_ = asked;
        loop_ = nextLoop_.load();
        loopInUse_ = loop_;
        playing_ = loop_ != nullptr;
        const int lead = countInAsked_ && loop_ ? loop_->countIn : 0;
        // A breath before the first click, so it never arrives half swallowed.
        beat_ = -lead - 0.12 * bpm_ / 60.0;
        nextCount_ = -lead;
        nextEvent_ = 0;
        passStart_ = 0;
    }
    if (!playAsked_) playing_ = false;
    const double from = beat_;
    if (playing_) schedule(frames);
    mix(stereo, frames);

    placeSeq_++;
    placePlaying_ = playing_;
    placeBeat_ = from;
    placeBpm_ = bpm_.load();
    placeNanos_ = nowNanos;
    placeSeq_++;
}

}  // namespace drums
