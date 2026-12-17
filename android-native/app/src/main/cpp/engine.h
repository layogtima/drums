// The sound of the app: a metronome, the written notes, and whatever you hit, mixed into one stream.
//
// Time is counted here, in audio frames, and nowhere else. The screen, the haptics and the moving line
// all ask this engine where the music is, so nothing the screen does can shift a click.
//
// render() runs on the audio thread: it never locks, allocates or waits. Everything else hands it work
// through atomics and a small queue. There is no Android in this file, so it can be tested on any machine.

#pragma once

#include <array>
#include <atomic>
#include <cstdint>
#include <memory>
#include <mutex>
#include <vector>

namespace drums {

constexpr int kVoices = 13;  // kick .. floor, in the order of Voice in Kit.kt
constexpr int kHatClosed = 3, kHatOpen = 4, kHatPedal = 5;

enum ClickKind { kBar = 0, kBeat = 1, kAnd = 2, kCount = 3 };

/** One take of one sound, mono, at its own sample rate. */
struct Sample {
    std::vector<float> pcm;
    float rate = 44100;
};

/** How one voice sounds: loudness layers from soft to loud, each a list of alternate takes. */
struct VoicePart {
    std::vector<std::vector<Sample>> layers;
    float gain = 0, pan = 0, rate = 1, send = 0;
};

struct Kit {
    std::array<VoicePart, kVoices> parts;
    float drift = 0;
};

/** Something that happens in a loop, at a beat. A click has a kind; a note has a voice and a loudness. */
struct Event {
    double beat;
    int click = -1;
    int voice = -1;
    float vel = 0;
};

/** An exercise as the engine plays it: events in order, round and round. */
struct Loop {
    double beats = 4;
    int countIn = 4;
    std::vector<Event> events;
};

/** Where the music is. `beat` runs on from pass to pass, and is negative during the count-in. */
struct Place {
    bool playing = false;
    double beat = 0;
    double bpm = 80;
    int64_t atNanos = 0;
};

class Engine {
public:
    explicit Engine(float sampleRate);

    // ── from any thread but the audio's ──
    void setKit(std::unique_ptr<Kit> kit);
    /** What plays from the next start(), or, if already playing, from the next time round. */
    void setLoop(std::unique_ptr<Loop> loop);
    void start(bool countIn);
    void stop();
    void setBpm(double bpm) { bpm_ = bpm; }
    void setOptions(bool click, bool ands, bool notes);
    void setLevels(float click, float kit);
    /** A hit, now. Returns false if the queue is full, which would take some doing. */
    bool hit(int voice, float vel);
    /** Grab a cymbal: whatever it is still ringing stops. */
    bool choke(int voice);
    Place place() const;
    /** The last `n` frames of the kit, in mono and without the click, for drawing. */
    void scope(float* out, int n) const;
    /** How many voices are sounding: the stream can rest when this is 0 and nothing is playing. */
    int sounding() const { return sounding_; }

    // ── the audio thread ──
    void render(float* stereo, int frames, int64_t nowNanos = 0);

private:
    struct Playing {
        const Sample* sample = nullptr;
        double pos = 0, step = 1;
        float left = 0, right = 0, send = 0;
        float fade = 1, fadeStep = 1;
        int delay = 0;
        int voice = -1;
        bool click = false;
        uint64_t born = 0;
    };
    struct Command {
        int voice;
        float vel;
        bool choke;
    };

    void makeClicks();
    Playing& freeVoice();
    void strike(int voice, float vel, int delay);
    void click(int kind, int delay);
    void release(int voice, int delay);
    void schedule(int frames);
    void fire(const Event& e, int delay);
    void mix(float* stereo, int frames);
    float noise();
    bool send(Command c);
    template <class T>
    void retire(T* old, std::vector<std::unique_ptr<T>>& kept);

    const float sr_;
    std::array<Sample, 4> clicks_;
    std::array<Playing, 48> voices_{};
    std::array<std::array<int, 8>, kVoices> turn_{};
    uint64_t strikes_ = 0;
    uint32_t seed_ = 0x9e3779b9;

    // Handed over whole, and kept until the audio thread has certainly let go.
    std::mutex handover_;
    std::vector<std::unique_ptr<Kit>> kits_;
    std::vector<std::unique_ptr<Loop>> loops_;
    std::atomic<const Kit*> kit_{nullptr};
    std::atomic<const Loop*> nextLoop_{nullptr};
    std::atomic<const Loop*> loopInUse_{nullptr};
    std::atomic<const Kit*> kitInUse_{nullptr};

    std::mutex senders_;
    std::array<Command, 64> queue_{};
    std::atomic<uint32_t> head_{0}, tail_{0};

    std::atomic<double> bpm_{80};
    std::atomic<bool> click_{true}, ands_{false}, notes_{false};
    std::atomic<float> clickLevel_{0.8f}, kitLevel_{0.9f};
    std::atomic<uint32_t> startAsked_{0};
    std::atomic<bool> playAsked_{false}, countInAsked_{true};
    std::atomic<int> sounding_{0};

    // The transport, as only the audio thread sees it.
    const Loop* loop_ = nullptr;
    uint32_t started_ = 0;
    bool playing_ = false;
    double beat_ = 0;      // where the next frame falls
    double passStart_ = 0; // the beat the current pass began on
    size_t nextEvent_ = 0;
    int nextCount_ = 0;

    // Published after every block: odd while it is being written.
    std::atomic<uint32_t> placeSeq_{0};
    std::atomic<bool> placePlaying_{false};
    std::atomic<double> placeBeat_{0}, placeBpm_{80};
    std::atomic<int64_t> placeNanos_{0};

    // A medium room: four delays feeding each other, darker as they fade.
    std::array<std::vector<float>, 4> lines_;
    std::array<size_t, 4> lineAt_{};
    std::array<float, 4> damp_{};
    std::array<float, 4> back_{};
    // And a gentle hand on the loud bits.
    float env_ = 0;

    static constexpr int kScope = 4096;
    std::array<std::atomic<float>, kScope> scope_{};
    std::atomic<uint32_t> scopeAt_{0};
};

/** Which loudness layer a hit gets. */
int layerFor(float vel, int layers);

}  // namespace drums
