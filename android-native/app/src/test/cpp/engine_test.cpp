// Plays the engine with no phone: are the clicks where they should be, to the sample, for ten minutes?
// Run with app/src/test/cpp/run.sh.

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>

#include "../../main/cpp/engine.h"

using namespace drums;

static int failures = 0;
static void check(bool ok, const char* what, double got = 0) {
    printf("%s  %s  (%g)\n", ok ? "ok  " : "FAIL", what, got);
    if (!ok) failures++;
}

static std::unique_ptr<Loop> beats(int n, int voice = -1) {
    auto loop = std::make_unique<Loop>();
    loop->beats = n;
    loop->countIn = n;
    for (int i = 0; i < n; i++) {
        loop->events.push_back({(double)i, i == 0 ? kBar : kBeat, -1, 0});
        loop->events.push_back({i + 0.5, kAnd, -1, 0});
        if (voice >= 0) loop->events.push_back({(double)i, -1, voice, 0.8f});
    }
    return loop;
}

static std::unique_ptr<Kit> beep(float seconds, float send = 0.1f) {
    auto kit = std::make_unique<Kit>();
    for (auto& p : kit->parts) {
        Sample s;
        s.rate = 48000;
        for (int i = 0; i < (int)(seconds * 48000); i++) s.pcm.push_back(std::sin(i * 0.05f) * 0.5f);
        p.layers = {{s}};
        p.gain = 1;
        p.send = send;
    }
    return kit;
}

/** Where sound begins after silence, in frames. */
static std::vector<long> onsets(const std::vector<float>& mono, float floor) {
    std::vector<long> out;
    long quiet = 100000;
    for (size_t i = 0; i < mono.size(); i++) {
        if (std::fabs(mono[i]) > floor) {
            if (quiet > 1000) out.push_back((long)i);
            quiet = 0;
        } else quiet++;
    }
    return out;
}

static std::vector<float> play(Engine& e, double seconds, int block, float sr) {
    std::vector<float> buf((size_t)block * 2), mono;
    for (long f = 0; f < (long)(seconds * sr); f += block) {
        e.render(buf.data(), block);
        for (int i = 0; i < block; i++) mono.push_back(buf[(size_t)i * 2]);
    }
    return mono;
}

int main() {
    const float sr = 48000;
    for (double bpm : {47.0, 80.0, 113.0, 240.0}) {
        for (int block : {96, 480}) {
            Engine e(sr);
            e.setLoop(beats(4));
            e.setBpm(bpm);
            e.start(true);
            const auto at = onsets(play(e, 600, block, sr), 0.004f);
            double worst = 0;
            for (size_t i = 1; i < at.size(); i++) worst = std::max(worst, std::fabs(at[i] - at[0] - i * 60.0 / bpm * sr));
            char what[96];
            snprintf(what, sizeof what, "%g bpm, blocks of %d: %zu clicks in 10 minutes, worst is off by frames", bpm, block, at.size());
            // Each kind of click rises at its own speed, so a few frames is the measuring and not the clock.
            check(worst < 24 && at.size() >= (size_t)(600 * bpm / 60) - 1, what, worst);
        }
    }
    {
        Engine e(sr);
        e.setLoop(beats(4));
        e.setBpm(100);
        e.start(true);
        play(e, 5, 96, sr);
        const double before = e.place().beat;
        e.setBpm(200);
        play(e, 0.002, 96, sr);
        check(std::fabs(e.place().beat - before) < 0.02, "a new tempo keeps the place", e.place().beat - before);
        play(e, 3, 96, sr);
        check(std::fabs(e.place().beat - before - 10) < 0.05, "and runs on at the new speed", e.place().beat - before);
    }
    {
        Engine e(sr);
        e.setKit(beep(0.05f, 0));
        e.setLoop(beats(4, 0));
        e.setOptions(false, false, true);
        e.setBpm(120);
        e.start(false);
        play(e, 1, 96, sr);
        auto silent = beats(4);
        e.setLoop(std::move(silent));
        const auto rest = onsets(play(e, 4, 96, sr), 0.05f);
        check(rest.size() == 2, "a new loop waits for the next time round", (double)rest.size());
    }
    {
        Engine e(sr);
        e.setKit(beep(3));
        e.hit(kHatOpen, 0.9f);
        play(e, 0.2, 96, sr);
        const int ringing = e.sounding();
        e.hit(kHatClosed, 0.01f);
        play(e, 0.3, 96, sr);
        check(ringing == 1 && e.sounding() == 1, "closing the hats chokes the open one", e.sounding());
        e.choke(kHatClosed);
        play(e, 0.4, 96, sr);
        check(e.sounding() == 0, "a grabbed cymbal stops", e.sounding());
        for (int i = 0; i < 60; i++) e.hit(i % kVoices, 1);
        const auto loud = play(e, 4, 96, sr);
        float peak = 0;
        bool sane = true;
        for (float x : loud) {
            peak = std::max(peak, std::fabs(x));
            sane = sane && std::isfinite(x);
        }
        check(sane && peak <= 1, "sixty hits at once stay inside the speaker", peak);
        const auto tail = play(e, 3, 96, sr);
        check(std::fabs(tail.back()) < 0.001f, "and the room goes quiet", tail.back());
    }
    printf("%s\n", failures ? "engine: FAILED" : "engine: all good");
    return failures ? 1 : 0;
}
